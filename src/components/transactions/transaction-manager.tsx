"use client";

import { ArrowDownLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import { createAccount, createTransaction, deleteTransaction, MutationResult, updateTransaction } from "@/app/(app)/transactions/actions";
import { formatCurrency } from "@/lib/finance/money";

type AccountOption = { id: string; name: string; kind: string };
type CategoryOption = { id: string; name: string; kind: "income" | "expense" | "both" };
type TransactionItem = {
  id: string;
  kind: "income" | "expense" | "transfer" | "refund" | "savings_contribution";
  scope: "personal" | "business";
  amount: string;
  description: string;
  transaction_date: string;
  category_id: string | null;
  category_name: string;
  account_id: string | null;
  transfer_account_id: string | null;
  merchant_or_recipient: string | null;
  income_source: string | null;
  business_project: string | null;
  item_name: string | null;
  notes: string | null;
};

type Filters = { q: string; kind: string; category: string; from: string; to: string; item: string; source: string };
type FormState = Omit<TransactionItem, "id" | "category_name">;

const initialForm: FormState = {
  kind: "expense", scope: "personal", amount: "", description: "", transaction_date: "", category_id: null,
  account_id: null, transfer_account_id: null, merchant_or_recipient: null, income_source: null,
  business_project: null, item_name: null, notes: null,
};

function dateLabel(value: string) {
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function field(value: string | null) { return value ?? ""; }

export function TransactionManager({
  categories, accounts, transactions, filters, page, pageSize, total,
  loadError, today,
}: {
  categories: CategoryOption[]; accounts: AccountOption[]; transactions: TransactionItem[];
  filters: Filters; page: number; pageSize: number; total: number; loadError: boolean; today: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>({ ...initialForm, transaction_date: today });
  const [message, setMessage] = useState<MutationResult | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [accountName, setAccountName] = useState("");
  const [accountKind, setAccountKind] = useState("bank");

  useEffect(() => { setIdempotencyKey(crypto.randomUUID()); }, []);

  const visibleCategories = useMemo(() => categories.filter((category) => {
    if (form.kind === "transfer" || form.kind === "savings_contribution") return false;
    if (form.kind === "income") return category.kind === "income" || category.kind === "both";
    return category.kind === "expense" || category.kind === "both";
  }), [categories, form.kind]);

  function setValue<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  function handleEdit(transaction: TransactionItem) {
    setEditingId(transaction.id);
    setForm({
      kind: transaction.kind, scope: transaction.scope, amount: transaction.amount, description: transaction.description,
      transaction_date: transaction.transaction_date, category_id: transaction.category_id,
      account_id: transaction.account_id, transfer_account_id: transaction.transfer_account_id,
      merchant_or_recipient: transaction.merchant_or_recipient, income_source: transaction.income_source,
      business_project: transaction.business_project, item_name: transaction.item_name, notes: transaction.notes,
    });
    setMessage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setEditingId(null);
    setForm({ ...initialForm, transaction_date: today });
    setIdempotencyKey(crypto.randomUUID());
  }

  async function submitTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("transaction_id", editingId ?? "");
    formData.set("idempotency_key", idempotencyKey || crypto.randomUUID());
    startTransition(async () => {
      const result = editingId ? await updateTransaction(formData) : await createTransaction(formData);
      setMessage(result);
      if (result.ok) {
        resetForm();
        router.refresh();
      }
    });
  }

  function removeTransaction(transaction: TransactionItem) {
    if (!window.confirm(`Delete “${transaction.description}”? You can review its saved history later.`)) return;
    startTransition(async () => {
      const result = await deleteTransaction(transaction.id);
      setMessage(result);
      if (result.ok) router.refresh();
    });
  }

  function addAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await createAccount(data);
      setMessage(result);
      if (result.ok) {
        setAccountName("");
        router.refresh();
      }
    });
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.kind) query.set("kind", filters.kind);
  if (filters.category) query.set("category", filters.category);
  if (filters.from) query.set("from", filters.from);
  if (filters.to) query.set("to", filters.to);
  if (filters.item) query.set("item", filters.item);
  if (filters.source) query.set("source", filters.source);
  const previousParams = new URLSearchParams(query.toString());
  previousParams.set("page", String(page - 1));
  const nextParams = new URLSearchParams(query.toString());
  nextParams.set("page", String(page + 1));
  const previousHref = page > 0 ? `/transactions?${previousParams.toString()}` : null;
  const nextHref = page + 1 < pageCount ? `/transactions?${nextParams.toString()}` : null;

  return <div className="page-stack">
    <div className="page-heading transaction-heading">
      <div><p className="eyebrow">YOUR LEDGER</p><h1>Transactions</h1><p className="muted">Record and review your personal and business activity.</p></div>
      <a className="button button-primary" href="#transaction-form"><Plus size={16} /> Add transaction</a>
    </div>

    <section className="panel transaction-entry" id="transaction-form">
      <div className="panel-heading entry-heading"><div><p className="eyebrow">MANUAL ENTRY</p><h2>{editingId ? "Edit transaction" : "Record a transaction"}</h2></div>{editingId && <button className="button button-quiet" type="button" onClick={resetForm} aria-label="Cancel editing"><X size={17} /></button>}</div>
      <form className="transaction-form" onSubmit={submitTransaction}>
        <input type="hidden" name="transaction_id" value={editingId ?? ""} />
        <input type="hidden" name="idempotency_key" value={idempotencyKey} />
        <div className="form-grid form-grid-three">
          <label>Description<input required name="description" maxLength={160} value={form.description} onChange={(event) => setValue("description", event.target.value)} placeholder="e.g. Groceries at the market" /></label>
          <label>Amount (NGN)<input required name="amount" type="number" min="0.01" max="9999999999999999.99" step="0.01" inputMode="decimal" value={form.amount} onChange={(event) => setValue("amount", event.target.value)} placeholder="0.00" /></label>
          <label>Date<input required name="transaction_date" type="date" value={form.transaction_date} onChange={(event) => setValue("transaction_date", event.target.value)} /></label>
        </div>
        <div className="form-grid form-grid-three">
          <label>Type<select name="kind" value={form.kind} onChange={(event) => { const kind = event.target.value as FormState["kind"]; setValue("kind", kind); setValue("category_id", null); if (kind !== "transfer") setValue("transfer_account_id", null); }}><option value="expense">Expense</option><option value="income">Income</option><option value="transfer">Transfer</option><option value="refund">Refund</option><option value="savings_contribution">Savings contribution</option></select></label>
          <label>Category<select required={form.kind !== "transfer" && form.kind !== "savings_contribution"} name="category_id" value={field(form.category_id)} onChange={(event) => setValue("category_id", event.target.value || null)} disabled={form.kind === "transfer" || form.kind === "savings_contribution"}><option value="">{form.kind === "transfer" || form.kind === "savings_contribution" ? "Not used for this type" : "Choose category"}</option>{visibleCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label>Finance type<select name="scope" value={form.scope} onChange={(event) => setValue("scope", event.target.value as FormState["scope"])}><option value="personal">Personal</option><option value="business">Business</option></select></label>
        </div>
        <div className="form-grid form-grid-three">
          <label>{form.kind === "transfer" ? "From account" : "Account (optional)"}<select name="account_id" required={form.kind === "transfer"} value={field(form.account_id)} onChange={(event) => setValue("account_id", event.target.value || null)}><option value="">{form.kind === "transfer" ? "Choose account" : "No account"}</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
          {form.kind === "transfer" ? <label>To account<select required name="transfer_account_id" value={field(form.transfer_account_id)} onChange={(event) => setValue("transfer_account_id", event.target.value || null)}><option value="">Choose destination</option>{accounts.filter((account) => account.id !== form.account_id).map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label> : <label>Merchant or recipient<input name="merchant_or_recipient" maxLength={120} value={field(form.merchant_or_recipient)} onChange={(event) => setValue("merchant_or_recipient", event.target.value)} placeholder="Optional" /></label>}
          {form.kind === "income" ? <label>Income source<input name="income_source" maxLength={120} value={field(form.income_source)} onChange={(event) => setValue("income_source", event.target.value)} placeholder="e.g. Salary or client" /></label> : <label>Item or service<input name="item_name" maxLength={120} value={field(form.item_name)} onChange={(event) => setValue("item_name", event.target.value)} placeholder="Optional" /></label>}
        </div>
        <div className="form-grid form-grid-two">
          <label>Business project<input name="business_project" maxLength={120} value={field(form.business_project)} onChange={(event) => setValue("business_project", event.target.value)} placeholder="Optional" /></label>
          <label>Notes<input name="notes" maxLength={1000} value={field(form.notes)} onChange={(event) => setValue("notes", event.target.value)} placeholder="Optional context" /></label>
        </div>
        {message && <p className={`form-message ${message.ok ? "form-success" : "form-error"}`} role="status">{message.message}</p>}
        <div className="form-actions"><span className="form-hint">Totals update after the record is saved.</span><button className="button button-primary" type="submit" disabled={isPending || !idempotencyKey}>{isPending ? "Saving…" : editingId ? <><Check size={15} /> Save changes</> : <><Plus size={15} /> Save transaction</>}</button></div>
      </form>
    </section>

    <details className="panel account-setup" open={accounts.length === 0}>
      <summary className="account-summary"><div><p className="eyebrow">ACCOUNTS</p><h2>{accounts.length ? `${accounts.length} account${accounts.length === 1 ? "" : "s"}` : "Add an account to track transfers"}</h2><p className="muted">Your own transfers stay separate from income and expenses.</p></div><span className="button button-outline"><Plus size={15} /> Add account</span></summary>
      <form className="account-form" onSubmit={addAccount}><label className="sr-only" htmlFor="new-account-name">Account name</label><input id="new-account-name" name="name" required maxLength={80} value={accountName} onChange={(event) => setAccountName(event.target.value)} placeholder="Account name" /><label className="sr-only" htmlFor="new-account-kind">Account type</label><select id="new-account-kind" name="kind" value={accountKind} onChange={(event) => setAccountKind(event.target.value)}><option value="bank">Bank</option><option value="cash">Cash</option><option value="mobile_money">Mobile money</option><option value="savings">Savings</option><option value="credit">Credit</option><option value="other">Other</option></select><button className="button button-outline" type="submit" disabled={isPending}><Plus size={15} /> Save account</button></form>
    </details>

    <section className="panel ledger-panel">
      <div className="panel-heading ledger-heading"><div><p className="eyebrow">ACTIVITY</p><h2>Transaction history</h2></div><span className="count-chip">{total} total</span></div>
      <form method="get" action="/transactions" className="filter-form">
        <label className="search-field"><span aria-hidden="true">⌕</span><input type="search" name="q" maxLength={80} defaultValue={filters.q} placeholder="Search descriptions" aria-label="Search transactions" /></label>
        <select name="kind" aria-label="Filter by type" defaultValue={filters.kind}><option value="">All types</option><option value="income">Income</option><option value="expense">Expenses</option><option value="refund">Refunds</option><option value="transfer">Transfers</option><option value="savings_contribution">Savings</option></select>
        <select name="category" aria-label="Filter by category" defaultValue={filters.category}><option value="">All categories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
        <input className="text-filter" type="search" name="item" maxLength={80} defaultValue={filters.item} placeholder="Item" aria-label="Filter by item" />
        <input className="text-filter" type="search" name="source" maxLength={80} defaultValue={filters.source} placeholder="Income source" aria-label="Filter by income source" />
        <label className="date-filter"><span>From</span><input type="date" name="from" defaultValue={filters.from} aria-label="Start date" /></label>
        <label className="date-filter"><span>To</span><input type="date" name="to" defaultValue={filters.to} aria-label="End date" /></label>
        <button className="button button-outline filter-submit" type="submit">Filter</button>
      </form>

      {loadError ? <div className="ledger-empty"><strong>We couldn’t load your transactions</strong><span>Refresh the page to try again.</span></div> : transactions.length === 0 ? <div className="ledger-empty"><span className="empty-icon"><ArrowDownLeft size={18} /></span><strong>{total === 0 ? "No transactions found" : "No transactions on this page"}</strong><span>{filters.q || filters.kind || filters.category || filters.from || filters.to || filters.item || filters.source ? "Try changing or clearing your filters." : "Your saved entries will appear here."}</span></div> : <div className="transaction-list">
        {transactions.map((transaction) => <article className="transaction-row" key={transaction.id}>
          <span className={`transaction-kind-icon kind-${transaction.kind}`}>{transaction.kind === "income" ? <ArrowDownLeft size={16} /> : transaction.kind === "transfer" ? <ArrowLeftRight size={16} /> : <ArrowUpRight size={16} />}</span>
          <div className="transaction-details"><strong>{transaction.description}</strong><span>{transaction.category_name} · {dateLabel(transaction.transaction_date)} · {transaction.scope}</span>{transaction.merchant_or_recipient && <small>{transaction.merchant_or_recipient}</small>}</div>
          <strong className={`transaction-amount amount-${transaction.kind}`}>{transaction.kind === "income" || transaction.kind === "refund" ? "+" : transaction.kind === "transfer" ? "↔ " : "−"}{formatCurrency(transaction.amount)}</strong>
          <div className="row-actions"><button type="button" className="icon-action" aria-label={`Edit ${transaction.description}`} onClick={() => handleEdit(transaction)}><Pencil size={15} /></button><button type="button" className="icon-action icon-delete" aria-label={`Delete ${transaction.description}`} onClick={() => removeTransaction(transaction)}><Trash2 size={15} /></button></div>
        </article>)}
      </div>}
      {!loadError && total > pageSize && <div className="pagination"><span>Page {page + 1} of {pageCount}</span><div>{previousHref ? <a className="button button-outline" href={previousHref}><ArrowRight className="arrow-reverse" size={15} /> Previous</a> : <span className="button button-disabled">Previous</span>}{nextHref ? <a className="button button-outline" href={nextHref}>Next <ArrowRight size={15} /></a> : <span className="button button-disabled">Next</span>}</div></div>}
    </section>
  </div>;
}
