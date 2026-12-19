"use client";

import { CircleAlert, CircleCheck, PiggyBank, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState, useTransition } from "react";
import { archiveGoal, createFinancialGoal, contributeToGoal, deleteBudget, PlanningResult, saveBudget } from "@/app/(app)/budgets/actions";
import { formatCurrency, fromMinorUnits, toMinorUnits } from "@/lib/finance/money";

type Category = { id: string; name: string; kind: "expense" | "both" };
type Budget = { id: string; category_id: string; category_name: string; amount: string; spent: string };
type Goal = { id: string; name: string; target_amount: string; target_date: string | null; contributed: string; idempotency_key: string };

export function BudgetsManager({ categories, budgets, goals, periodStart, today, dataError }: {
  categories: Category[]; budgets: Budget[]; goals: Goal[]; periodStart: string; today: string; dataError: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<PlanningResult | null>(null);
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [showGoalForm, setShowGoalForm] = useState(false);

  function submitBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    data.set("period_start", periodStart);
    startTransition(async () => {
      try {
        const result = await saveBudget(data);
        setMessage(result);
        if (result.ok) { setShowBudgetForm(false); router.refresh(); }
      } catch (_e) {
        setMessage({ ok: false, message: "Something went wrong. Please try again." });
      }
    });
  }

  function submitGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      try {
        const result = await createFinancialGoal(data);
        setMessage(result);
        if (result.ok) { setShowGoalForm(false); router.refresh(); }
      } catch (_e) {
        setMessage({ ok: false, message: "Something went wrong. Please try again." });
      }
    });
  }

  function removeBudget(budget: Budget) {
    if (!window.confirm(`Remove the ${budget.category_name} budget?`)) return;
    startTransition(async () => {
      try {
        const result = await deleteBudget(budget.id);
        setMessage(result);
        if (result.ok) router.refresh();
      } catch (_e) {
        setMessage({ ok: false, message: "Could not delete. Please try again." });
      }
    });
  }

  function removeGoal(goal: Goal) {
    if (!window.confirm(`Archive "${goal.name}"? Its contributions stay in your transaction history.`)) return;
    startTransition(async () => {
      try {
        const result = await archiveGoal(goal.id);
        setMessage(result);
        if (result.ok) router.refresh();
      } catch (_e) {
        setMessage({ ok: false, message: "Could not archive. Please try again." });
      }
    });
  }

  return <div className="page-stack">
    <div className="page-heading"><div><p className="eyebrow">SPENDING PLAN</p><h1>Budgets & goals</h1><p className="muted">Plan with category limits and track savings progress from recorded transactions.</p></div></div>
    {message && <p className={`form-message ${message.ok ? "form-success" : "form-error"}`} role="status">{message.message}</p>}
    {dataError && <p className="form-message form-error" role="status">We couldn’t load all of your planning data. Refresh to try again.</p>}

    <section className="budget-overview balance-card"><div className="balance-topline"><span>MONTHLY BUDGET · {new Intl.DateTimeFormat("en-NG", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${periodStart}T00:00:00.000Z`)).toUpperCase()}</span><span className="currency-pill">NGN</span></div><p className="budget-overview-value">{budgets.length ? formatCurrency(fromMinorUnits(budgets.reduce((sum, budget) => sum + (toMinorUnits(budget.amount) ?? 0n) - (toMinorUnits(budget.spent) ?? 0n), 0n))) : "—"}</p><p className="balance-note">Remaining across {budgets.length} active category {budgets.length === 1 ? "budget" : "budgets"}.</p><div className="budget-total-row"><span>{formatCurrency(fromMinorUnits(budgets.reduce((sum, budget) => sum + (toMinorUnits(budget.spent) ?? 0n), 0n)))} spent</span><span>{formatCurrency(fromMinorUnits(budgets.reduce((sum, budget) => sum + (toMinorUnits(budget.amount) ?? 0n), 0n)))} allocated</span></div></section>

    <section className="panel planning-panel">
      <div className="panel-heading"><div><p className="eyebrow">MONTHLY LIMITS</p><h2>Category budgets</h2></div><button className="button button-primary" type="button" onClick={() => setShowBudgetForm(!showBudgetForm)}><Plus size={15} /> New budget</button></div>
      {showBudgetForm && <form className="planning-form" onSubmit={submitBudget}><label>Category<select name="category_id" required defaultValue=""><option value="" disabled>Choose expense category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label>Monthly limit (NGN)<input type="number" name="amount" required min="0.01" step="0.01" inputMode="decimal" placeholder="e.g. 120000" /></label><button className="button button-primary" disabled={pending} type="submit">Save budget</button></form>}
      {budgets.length ? <div className="budget-list">{budgets.map((budget) => <BudgetCard key={budget.id} budget={budget} onDelete={removeBudget} pending={pending} />)}</div> : <div className="planning-empty"><span className="empty-icon"><CircleCheck size={18} /></span><strong>No monthly budgets yet</strong><span>Set a category limit to compare your planned spending with recorded activity.</span></div>}
    </section>

    <section className="panel planning-panel goals-panel">
      <div className="panel-heading"><div><p className="eyebrow">SAVING TOWARDS WHAT MATTERS</p><h2>Financial goals</h2></div><button className="button button-outline" type="button" onClick={() => setShowGoalForm(!showGoalForm)}><Plus size={15} /> New goal</button></div>
      {showGoalForm && <form className="planning-form goal-create-form" onSubmit={submitGoal}><label>Goal name<input name="name" required maxLength={100} placeholder="Emergency fund" /></label><label>Target amount (NGN)<input type="number" name="target_amount" required min="0.01" step="0.01" inputMode="decimal" placeholder="e.g. 1000000" /></label><label>Target date (optional)<input type="date" name="target_date" min={today} /></label><button className="button button-primary" disabled={pending} type="submit">Create goal</button></form>}
      {goals.length ? <div className="goal-grid">{goals.map((goal) => <GoalCard key={goal.id} goal={goal} today={today} pending={pending} onArchive={removeGoal} onResult={setMessage} />)}</div> : <div className="planning-empty"><span className="empty-icon"><PiggyBank size={18} /></span><strong>No savings goals yet</strong><span>Create a goal and add verified contributions to track your progress.</span></div>}
    </section>
  </div>;
}

function BudgetCard({ budget, onDelete, pending }: { budget: Budget; onDelete: (item: Budget) => void; pending: boolean }) {
  const limit = toMinorUnits(budget.amount) ?? 0n;
  const spent = toMinorUnits(budget.spent) ?? 0n;
  const remaining = limit - spent;
  const rawPercent = limit > 0n ? Number((spent * 10000n + limit / 2n) / limit) / 100 : 0;
  const barPercent = Math.min(100, Math.max(0, rawPercent));
  const isOver = spent >= limit;
  return <article className="budget-row"><span className="budget-icon"><CircleAlert size={16} /></span><div className="budget-row-main"><div className="budget-row-top"><div><strong>{budget.category_name}</strong><small>{formatCurrency(budget.spent)} of {formatCurrency(budget.amount)} spent</small></div><button className="icon-action icon-delete" type="button" disabled={pending} aria-label={`Remove ${budget.category_name} budget`} onClick={() => onDelete(budget)}><Trash2 size={15} /></button></div><div className="budget-progress"><i className={isOver ? "progress-over" : ""} style={{ width: `${barPercent}%` }} /></div><div className="budget-row-bottom"><span className={isOver ? "negative-value" : ""}>{isOver ? `${rawPercent.toFixed(0)}% used` : `${rawPercent.toFixed(0)}% used`}</span><span className={isOver ? "negative-value" : ""}>{remaining < 0n ? `${formatCurrency(fromMinorUnits(-remaining))} over` : `${formatCurrency(fromMinorUnits(remaining))} left`}</span></div></div></article>;
}

function GoalCard({ goal, today, pending, onArchive, onResult }: { goal: Goal; today: string; pending: boolean; onArchive: (goal: Goal) => void; onResult: (result: PlanningResult) => void }) {
  const router = useRouter();
  const [contribution, setContribution] = useState("");
  const [saving, setSaving] = useState(false);
  const target = toMinorUnits(goal.target_amount) ?? 0n;
  const saved = toMinorUnits(goal.contributed) ?? 0n;
  const percent = target > 0n ? Number((saved * 10000n + target / 2n) / target) / 100 : 0;
  const width = Math.min(100, Math.max(0, percent));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startSubmit(data);
  }
  function startSubmit(data: FormData) {
    // Each rendered form gets a fresh idempotency key, reused if the request is retried.
    const key = data.get("idempotency_key");
    if (typeof key !== "string" || !key) data.set("idempotency_key", goal.idempotency_key);
    setSaving(true);
    void contributeToGoal(data).then((result) => { onResult(result); if (result.ok) { setContribution(""); router.refresh(); } }).finally(() => setSaving(false));
  }
  return <article className="goal-card"><div className="goal-card-top"><span className="goal-icon"><PiggyBank size={16} /></span><button type="button" className="icon-action" aria-label={`Archive ${goal.name}`} disabled={pending || saving} onClick={() => onArchive(goal)}><Trash2 size={15} /></button></div><h3>{goal.name}</h3><div className="goal-values"><strong>{formatCurrency(goal.contributed)}</strong><span>of {formatCurrency(goal.target_amount)}</span></div><div className="budget-progress"><i style={{ width: `${width}%` }} /></div><div className="goal-foot"><span>{percent.toFixed(0)}% complete</span>{goal.target_date && <span>Target {goal.target_date}</span>}</div><form className="goal-contribution-form" onSubmit={submit}><input type="hidden" name="goal_id" value={goal.id} /><input type="hidden" name="idempotency_key" value={goal.idempotency_key} /><input type="hidden" name="transaction_date" value={today} /><label className="sr-only" htmlFor={`contribution-${goal.id}`}>Contribution amount for {goal.name}</label><input id={`contribution-${goal.id}`} name="amount" type="number" required min="0.01" step="0.01" inputMode="decimal" value={contribution} onChange={(event) => setContribution(event.target.value)} placeholder="Contribution amount" /><button className="button button-outline" type="submit" disabled={pending || saving || !contribution}><Plus size={14} /> {saving ? "Saving…" : "Add"}</button></form></article>;
}
