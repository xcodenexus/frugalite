"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizeAmount } from "@/lib/finance/money";

export type MutationResult = { ok: true; message: string } | { ok: false; message: string };

const idField = z.string().uuid().or(z.literal(""));
const transactionSchema = z.object({
  transaction_id: idField,
  idempotency_key: z.string().min(8).max(128),
  kind: z.enum(["income", "expense", "transfer", "refund", "savings_contribution"]),
  scope: z.enum(["personal", "business"]),
  amount: z.string().max(20),
  description: z.string().trim().min(1).max(160),
  transaction_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category_id: idField,
  account_id: idField,
  transfer_account_id: idField,
  merchant_or_recipient: z.string().trim().max(120),
  income_source: z.string().trim().max(120),
  business_project: z.string().trim().max(120),
  item_name: z.string().trim().max(120),
  notes: z.string().trim().max(1000),
}).superRefine((value, context) => {
  if (value.kind === "transfer") {
    if (!value.account_id || !value.transfer_account_id) context.addIssue({ code: "custom", message: "Choose both accounts for this transfer." });
    if (value.account_id && value.account_id === value.transfer_account_id) context.addIssue({ code: "custom", message: "Choose two different accounts." });
  } else if (value.transfer_account_id) {
    context.addIssue({ code: "custom", message: "A destination account is only used for transfers." });
  }
});

function formString(data: FormData, key: string): string {
  const value = data.get(key);
  return typeof value === "string" ? value : "";
}

function errorResult(message: string): MutationResult {
  return { ok: false, message };
}

function okResult(message: string): MutationResult {
  revalidatePath("/", "layout");
  revalidatePath("/transactions");
  return { ok: true, message };
}

async function validateUserAndSupabase() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: errorResult("Supabase is not configured yet."), supabase: null, userId: null };
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { error: errorResult("Your session ended. Sign in again."), supabase: null, userId: null };
  return { error: null, supabase, userId: user.id };
}

async function validateCategory(supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>, categoryId: string, kind: string) {
  if (!categoryId) return kind === "transfer" || kind === "savings_contribution";
  if (kind === "transfer" || kind === "savings_contribution") return false;
  const { data, error } = await supabase.from("categories").select("id, kind").eq("id", categoryId).maybeSingle();
  if (error || !data) return false;
  return data.kind === "both" || (kind === "income" && data.kind === "income") || (kind !== "income" && data.kind === "expense");
}

function isValidDate(value: string): boolean {
  if (value.startsWith("0000")) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function createTransaction(formData: FormData): Promise<MutationResult> {
  const parsed = transactionSchema.safeParse(Object.fromEntries([
    "transaction_id", "idempotency_key", "kind", "scope", "amount", "description", "transaction_date", "category_id", "account_id", "transfer_account_id", "merchant_or_recipient", "income_source", "business_project", "item_name", "notes",
  ].map((key) => [key, formString(formData, key)])));
  if (!parsed.success) return errorResult(parsed.error.issues[0]?.message ?? "Check the transaction details and try again.");
  if (parsed.data.transaction_id) return errorResult("This transaction already exists. Refresh the page and try again.");
  const normalizedAmount = normalizeAmount(parsed.data.amount);
  if (!normalizedAmount) return errorResult("Enter an amount greater than zero, with up to two decimal places.");
  if (!isValidDate(parsed.data.transaction_date)) return errorResult("Choose a valid transaction date.");

  const auth = await validateUserAndSupabase();
  if (auth.error || !auth.supabase || !auth.userId) return auth.error ?? errorResult("Sign in to continue.");
  if (!await validateCategory(auth.supabase, parsed.data.category_id, parsed.data.kind)) return errorResult("Choose a category that matches this transaction type.");

  const values = {
    user_id: auth.userId,
    kind: parsed.data.kind,
    scope: parsed.data.scope,
    amount: normalizedAmount,
    description: parsed.data.description,
    transaction_date: parsed.data.transaction_date,
    category_id: parsed.data.category_id || null,
    account_id: parsed.data.account_id || null,
    transfer_account_id: parsed.data.kind === "transfer" ? parsed.data.transfer_account_id : null,
    merchant_or_recipient: parsed.data.merchant_or_recipient || null,
    income_source: parsed.data.income_source || null,
    business_project: parsed.data.business_project || null,
    item_name: parsed.data.item_name || null,
    notes: parsed.data.notes || null,
    idempotency_key: parsed.data.idempotency_key,
  };
  const { error } = await auth.supabase.from("transactions").insert(values);
  if (error?.code === "23505") {
    const { data: existing } = await auth.supabase.from("transactions").select("id").eq("user_id", auth.userId).eq("idempotency_key", parsed.data.idempotency_key).maybeSingle();
    if (existing) return okResult("This transaction was already recorded.");
  }
  if (error) return errorResult("We couldn’t save this transaction. Check the accounts and try again.");
  return okResult("Transaction recorded.");
}

export async function updateTransaction(formData: FormData): Promise<MutationResult> {
  const parsed = transactionSchema.safeParse(Object.fromEntries([
    "transaction_id", "idempotency_key", "kind", "scope", "amount", "description", "transaction_date", "category_id", "account_id", "transfer_account_id", "merchant_or_recipient", "income_source", "business_project", "item_name", "notes",
  ].map((key) => [key, formString(formData, key)])));
  if (!parsed.success || !parsed.data.transaction_id) return errorResult("Check the transaction details and try again.");
  const normalizedAmount = normalizeAmount(parsed.data.amount);
  if (!normalizedAmount) return errorResult("Enter an amount greater than zero, with up to two decimal places.");
  if (!isValidDate(parsed.data.transaction_date)) return errorResult("Choose a valid transaction date.");

  const auth = await validateUserAndSupabase();
  if (auth.error || !auth.supabase || !auth.userId) return auth.error ?? errorResult("Sign in to continue.");
  if (!await validateCategory(auth.supabase, parsed.data.category_id, parsed.data.kind)) return errorResult("Choose a category that matches this transaction type.");
  const { data, error } = await auth.supabase.from("transactions").update({
    kind: parsed.data.kind,
    scope: parsed.data.scope,
    amount: normalizedAmount,
    description: parsed.data.description,
    transaction_date: parsed.data.transaction_date,
    category_id: parsed.data.category_id || null,
    account_id: parsed.data.account_id || null,
    transfer_account_id: parsed.data.kind === "transfer" ? parsed.data.transfer_account_id : null,
    merchant_or_recipient: parsed.data.merchant_or_recipient || null,
    income_source: parsed.data.income_source || null,
    business_project: parsed.data.business_project || null,
    item_name: parsed.data.item_name || null,
    notes: parsed.data.notes || null,
  }).eq("id", parsed.data.transaction_id).eq("user_id", auth.userId).select("id").maybeSingle();
  if (error || !data) return errorResult("We couldn’t update this transaction. Refresh and check that it still exists.");
  return okResult("Transaction updated. Its previous version is kept in your history.");
}

export async function deleteTransaction(transactionId: string): Promise<MutationResult> {
  if (!z.string().uuid().safeParse(transactionId).success) return errorResult("Invalid transaction.");
  const auth = await validateUserAndSupabase();
  if (auth.error || !auth.supabase || !auth.userId) return auth.error ?? errorResult("Sign in to continue.");
  const { data, error } = await auth.supabase.from("transactions").delete().eq("id", transactionId).eq("user_id", auth.userId).select("id").maybeSingle();
  if (error || !data) return errorResult("We couldn’t delete this transaction. Refresh and try again.");
  return okResult("Transaction deleted. Its previous version is kept in your history.");
}

const accountSchema = z.object({
  name: z.string().trim().min(1).max(80),
  kind: z.enum(["cash", "bank", "mobile_money", "savings", "credit", "other"]),
});

export async function createAccount(formData: FormData): Promise<MutationResult> {
  const parsed = accountSchema.safeParse({ name: formString(formData, "name"), kind: formString(formData, "kind") });
  if (!parsed.success) return errorResult("Enter an account name and type.");
  const auth = await validateUserAndSupabase();
  if (auth.error || !auth.supabase || !auth.userId) return auth.error ?? errorResult("Sign in to continue.");
  const { error } = await auth.supabase.from("accounts").insert({ user_id: auth.userId, name: parsed.data.name, kind: parsed.data.kind, currency_code: "NGN", opening_balance: "0" });
  if (error) return errorResult("We couldn’t add the account. Try again.");
  return okResult("Account added.");
}
