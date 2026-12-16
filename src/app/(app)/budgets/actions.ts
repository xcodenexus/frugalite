"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { normalizeAmount } from "@/lib/finance/money";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type PlanningResult = { ok: true; message: string } | { ok: false; message: string };
const field = (form: FormData, key: string) => typeof form.get(key) === "string" ? String(form.get(key)).trim() : "";
const idSchema = z.string().uuid();

async function authenticatedClient() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data: { user }, error } = await supabase.auth.getUser();
  return error || !user ? null : { supabase, userId: user.id };
}

function success(message: string): PlanningResult {
  revalidatePath("/", "layout");
  revalidatePath("/budgets");
  revalidatePath("/recaps");
  return { ok: true, message };
}

function validPeriodStart(value: string): boolean {
  if (!/^\d{4}-\d{2}-01$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function saveBudget(formData: FormData): Promise<PlanningResult> {
  const categoryId = field(formData, "category_id");
  const periodStart = field(formData, "period_start");
  const amount = normalizeAmount(field(formData, "amount"));
  if (!idSchema.safeParse(categoryId).success || !validPeriodStart(periodStart) || !amount) return { ok: false, message: "Choose a category, month, and positive budget amount." };
  const auth = await authenticatedClient();
  if (!auth) return { ok: false, message: "Your session ended. Sign in again." };
  const { data: category, error: categoryError } = await auth.supabase.from("categories").select("id,kind").eq("id", categoryId).maybeSingle();
  if (categoryError || !category || (category.kind !== "expense" && category.kind !== "both")) return { ok: false, message: "Choose an expense category." };
  const { error } = await auth.supabase.from("budgets").upsert({ user_id: auth.userId, category_id: categoryId, period_start: periodStart, amount, currency_code: "NGN" }, { onConflict: "user_id,category_id,period_start" });
  if (error) return { ok: false, message: "We couldn’t save this budget. Try again." };
  return success("Budget saved.");
}

export async function deleteBudget(budgetId: string): Promise<PlanningResult> {
  if (!idSchema.safeParse(budgetId).success) return { ok: false, message: "Invalid budget." };
  const auth = await authenticatedClient();
  if (!auth) return { ok: false, message: "Your session ended. Sign in again." };
  const { data, error } = await auth.supabase.from("budgets").delete().eq("id", budgetId).eq("user_id", auth.userId).select("id").maybeSingle();
  if (error || !data) return { ok: false, message: "We couldn’t remove this budget." };
  return success("Budget removed.");
}

export async function createFinancialGoal(formData: FormData): Promise<PlanningResult> {
  const name = field(formData, "name");
  const targetAmount = normalizeAmount(field(formData, "target_amount"));
  const targetDate = field(formData, "target_date");
  if (!name || name.length > 100 || !targetAmount) return { ok: false, message: "Add a goal name and a positive target amount." };
  if (targetDate && (targetDate.startsWith("0000") || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate) || !Number.isFinite(new Date(`${targetDate}T00:00:00.000Z`).getTime()) || new Date(`${targetDate}T00:00:00.000Z`).toISOString().slice(0, 10) !== targetDate)) return { ok: false, message: "Choose a valid target date." };
  const auth = await authenticatedClient();
  if (!auth) return { ok: false, message: "Your session ended. Sign in again." };
  const { error } = await auth.supabase.from("financial_goals").insert({ user_id: auth.userId, name, target_amount: targetAmount, currency_code: "NGN", target_date: targetDate || null });
  if (error) return { ok: false, message: "We couldn’t create this goal." };
  return success("Goal created.");
}

export async function contributeToGoal(formData: FormData): Promise<PlanningResult> {
  const goalId = field(formData, "goal_id");
  const amount = normalizeAmount(field(formData, "amount"));
  const date = field(formData, "transaction_date");
  const key = field(formData, "idempotency_key");
  if (!idSchema.safeParse(goalId).success || !amount || !idSchema.safeParse(key).success) return { ok: false, message: "Enter a valid contribution amount." };
  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith("0000") || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) return { ok: false, message: "Choose a valid contribution date." };
  const auth = await authenticatedClient();
  if (!auth) return { ok: false, message: "Your session ended. Sign in again." };
  const { data: goal, error: goalError } = await auth.supabase.from("financial_goals").select("id,name").eq("id", goalId).eq("user_id", auth.userId).is("archived_at", null).maybeSingle();
  if (goalError || !goal) return { ok: false, message: "That goal is unavailable." };
  const { error } = await auth.supabase.from("transactions").insert({
    user_id: auth.userId,
    kind: "savings_contribution",
    scope: "personal",
    amount,
    currency_code: "NGN",
    description: `Contribution to ${goal.name}`.slice(0, 160),
    transaction_date: date,
    goal_id: goal.id,
    idempotency_key: key,
  });
  if (error?.code === "23505") {
    const { data: existing } = await auth.supabase.from("transactions").select("id").eq("user_id", auth.userId).eq("idempotency_key", key).maybeSingle();
    if (existing) return success("Contribution already recorded.");
  }
  if (error) return { ok: false, message: "We couldn’t save this contribution." };
  return success("Savings contribution recorded.");
}

export async function archiveGoal(goalId: string): Promise<PlanningResult> {
  if (!idSchema.safeParse(goalId).success) return { ok: false, message: "Invalid goal." };
  const auth = await authenticatedClient();
  if (!auth) return { ok: false, message: "Your session ended. Sign in again." };
  const { data, error } = await auth.supabase.from("financial_goals").update({ archived_at: new Date().toISOString() }).eq("id", goalId).eq("user_id", auth.userId).is("archived_at", null).select("id").maybeSingle();
  if (error || !data) return { ok: false, message: "We couldn’t archive this goal." };
  return success("Goal archived.");
}
