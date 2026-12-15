import type { Metadata } from "next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TransactionManager } from "@/components/transactions/transaction-manager";

export const metadata: Metadata = { title: "Transactions" };
const pageSize = 20;
const allowedKinds = new Set(["income", "expense", "transfer", "refund", "savings_contribution"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validDate(value: string | undefined): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  if (value.startsWith("0000")) return "";
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : "";
}

function getSingle(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const search = getSingle(params.q).trim().slice(0, 80);
  const kind = allowedKinds.has(getSingle(params.kind)) ? getSingle(params.kind) : "";
  const category = uuidPattern.test(getSingle(params.category)) ? getSingle(params.category) : "";
  const from = validDate(getSingle(params.from));
  const to = validDate(getSingle(params.to));
  const item = getSingle(params.item).trim().slice(0, 80);
  const source = getSingle(params.source).trim().slice(0, 80);
  const requestedPage = Number.parseInt(getSingle(params.page), 10);
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 0 ? Math.min(requestedPage, 100_000) : 0;
  const filters = { q: search, kind, category, from, to, item, source };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <TransactionManager categories={[]} accounts={[]} transactions={[]} filters={filters} page={0} pageSize={pageSize} total={0} loadError today="" />;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <TransactionManager categories={[]} accounts={[]} transactions={[]} filters={filters} page={0} pageSize={pageSize} total={0} loadError today="" />;

  const [categoriesResult, accountsResult] = await Promise.all([
    supabase.from("categories").select("id, name, kind").order("name"),
    supabase.from("accounts").select("id, name, kind").is("archived_at", null).order("name"),
  ]);
  const categories = categoriesResult.data ?? [];
  const accounts = accountsResult.data ?? [];
  const categoryNames = new Map(categories.map((item) => [item.id, item.name]));

  let transactionQuery = supabase.from("transactions")
    .select("id,kind,scope,amount,description,transaction_date,category_id,account_id,transfer_account_id,merchant_or_recipient,income_source,business_project,item_name,notes", { count: "exact" })
    .eq("user_id", user.id)
    .order("transaction_date", { ascending: false })
    .order("created_at", { ascending: false });
  const likePattern = (value: string) => `%${value.replace(/[\\%_*]/g, "\\$&")}%`;
  if (search) transactionQuery = transactionQuery.ilike("description", likePattern(search));
  if (kind) transactionQuery = transactionQuery.eq("kind", kind);
  if (category) transactionQuery = transactionQuery.eq("category_id", category);
  if (item) transactionQuery = transactionQuery.ilike("item_name", likePattern(item));
  if (source) transactionQuery = transactionQuery.ilike("income_source", likePattern(source));
  if (from) transactionQuery = transactionQuery.gte("transaction_date", from);
  if (to) transactionQuery = transactionQuery.lte("transaction_date", to);
  const { data: transactionData, error, count } = await transactionQuery.range(page * pageSize, page * pageSize + pageSize - 1);
  const transactions = (transactionData ?? []).map((transaction) => ({
    ...transaction,
    amount: String(transaction.amount),
    category_name: transaction.category_id ? categoryNames.get(transaction.category_id) ?? "Other" : "Uncategorized",
  }));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

  return <TransactionManager categories={categories} accounts={accounts} transactions={transactions} filters={filters} page={page} pageSize={pageSize} total={count ?? 0} loadError={Boolean(error || categoriesResult.error || accountsResult.error)} today={today} />;
}
