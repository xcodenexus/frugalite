import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getLagosToday, getMonthPeriod } from "@/lib/finance/date-period";
import { fromMinorUnits, toMinorUnits } from "@/lib/finance/money";
import { parsePeriodSummary } from "@/lib/finance/period-summary";
import { BudgetsManager } from "@/components/budgets/budgets-manager";

export const metadata: Metadata = { title: "Budgets & goals" };

export default async function BudgetsPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <BudgetsManager categories={[]} budgets={[]} goals={[]} periodStart="" today="" dataError />;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <BudgetsManager categories={[]} budgets={[]} goals={[]} periodStart="" today="" dataError />;
  const today = getLagosToday();
  const periodStart = getMonthPeriod(today, 0).start;
  const [categoriesResult, budgetResult, goalsResult, summaryResult] = await Promise.all([
    supabase.from("categories").select("id,name,kind").order("name"),
    supabase.from("budgets").select("id,category_id,amount").eq("user_id", user.id).eq("period_start", periodStart),
    supabase.from("financial_goals").select("id,name,target_amount,target_date").eq("user_id", user.id).is("archived_at", null).order("created_at", { ascending: false }),
    supabase.rpc("get_financial_period_summary_v2", { p_start: periodStart, p_end: today }),
  ]);
  const summary = parsePeriodSummary(summaryResult.data);
  const categories = (categoriesResult.data ?? []).filter((item) => item.kind === "expense" || item.kind === "both").map((item) => ({ id: item.id, name: item.name, kind: item.kind as "expense" | "both" }));
  const categoryNames = new Map(categories.map((item) => [item.id, item.name]));
  const spending = new Map((summary?.expenses_by_category ?? []).map((item) => [item.category_id ?? "", item.amount]));
  const budgets = (budgetResult.data ?? []).map((item) => ({ id: item.id, category_id: item.category_id, category_name: categoryNames.get(item.category_id) ?? "Category", amount: String(item.amount), spent: spending.get(item.category_id) ?? "0.00" }));

  const goals = goalsResult.data ?? [];
  const goalIds = goals.map((goal) => goal.id);
  let contributionError = false;
  const contributions = new Map<string, bigint>();
  if (goalIds.length) {
    const contributionResult = await supabase.from("transactions").select("goal_id,amount").eq("user_id", user.id).eq("kind", "savings_contribution").lte("transaction_date", today).in("goal_id", goalIds);
    contributionError = Boolean(contributionResult.error);
    for (const row of contributionResult.data ?? []) {
      if (!row.goal_id) continue;
      contributions.set(row.goal_id, (contributions.get(row.goal_id) ?? 0n) + (toMinorUnits(String(row.amount)) ?? 0n));
    }
  }
  const goalCards = goals.map((goal) => ({ id: goal.id, name: goal.name, target_amount: String(goal.target_amount), target_date: goal.target_date, contributed: fromMinorUnits(contributions.get(goal.id) ?? 0n), idempotency_key: randomUUID() }));
  const dataError = Boolean(categoriesResult.error || budgetResult.error || goalsResult.error || summaryResult.error || contributionError || !summary);
  return <BudgetsManager categories={categories} budgets={budgets} goals={goalCards} periodStart={periodStart} today={today} dataError={dataError} />;
}
