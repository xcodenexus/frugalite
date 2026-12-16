import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BriefcaseBusiness, CircleDollarSign, TrendingDown, TrendingUp } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getLagosToday, getMonthPeriod } from "@/lib/finance/date-period";
import { formatCurrency, fromMinorUnits, toMinorUnits } from "@/lib/finance/money";
import { parsePeriodSummary, type PeriodSummary } from "@/lib/finance/period-summary";
import { amountChange, CategoryDonut, SpendingTrendChart } from "@/components/insights/summary-charts";

export const metadata: Metadata = { title: "Analytics" };

function summaryOf(value: unknown): PeriodSummary | null { return parsePeriodSummary(value); }

export default async function AnalyticsPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <AnalyticsUnavailable />;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <AnalyticsUnavailable />;
  const today = getLagosToday();
  const currentPeriod = getMonthPeriod(today, 0);
  const previousPeriod = getMonthPeriod(today, -1);
  const yearStart = `${today.slice(0, 4)}-01-01`;
  const [currentResult, previousResult, yearResult] = await Promise.all([
    supabase.rpc("get_financial_period_summary_v2", { p_start: currentPeriod.start, p_end: currentPeriod.end }),
    supabase.rpc("get_financial_period_summary_v2", { p_start: previousPeriod.start, p_end: previousPeriod.end }),
    supabase.rpc("get_financial_period_summary_v2", { p_start: yearStart, p_end: today }),
  ]);
  const current = summaryOf(currentResult.data);
  const previous = summaryOf(previousResult.data);
  const year = summaryOf(yearResult.data);
  if (!current || !previous || !year) return <AnalyticsUnavailable />;

  const incomeChange = amountChange(current.income, previous.income);
  const expenseChange = amountChange(current.expenses, previous.expenses);
  const currentExpenseMinor = toMinorUnits(current.expenses) ?? 0n;
  const previousExpenseMinor = toMinorUnits(previous.expenses) ?? 0n;
  const largestExpensePeriod = currentExpenseMinor > previousExpenseMinor ? currentExpenseMinor : previousExpenseMinor;
  const barWidth = (value: bigint) => largestExpensePeriod <= 0n || value <= 0n ? "0%" : `${Math.max(3, Number((value * 10000n) / largestExpensePeriod) / 100)}%`;
  const previousCategories = new Map(previous.expenses_by_category.map((item) => [item.category_id ?? item.category_name, toMinorUnits(item.amount) ?? 0n]));
  const categoryChanges = current.expenses_by_category.map((item) => {
    const now = toMinorUnits(item.amount) ?? 0n;
    const before = previousCategories.get(item.category_id ?? item.category_name) ?? 0n;
      return { ...item, delta: now - before };
  }).filter((item) => item.delta !== 0n).sort((a, b) => a.delta > b.delta ? -1 : a.delta < b.delta ? 1 : 0);
  const frequentItems = current.most_frequent_items;

  return <div className="page-stack">
    <div className="page-heading"><div><p className="eyebrow">MONEY INSIGHTS</p><h1>Analytics</h1><p className="muted">Explore actual income, spending, and business activity for {currentPeriod.label}.</p></div><span className="select-chip">NGN · {currentPeriod.label}</span></div>
    <div className="analytics-stat-grid">
      <MetricCard label="INCOME THIS MONTH" value={formatCurrency(current.income)} change={incomeChange.percent} positiveWhenIncrease />
      <MetricCard label="EXPENSES THIS MONTH" value={formatCurrency(current.expenses)} change={expenseChange.percent} positiveWhenIncrease={false} />
      <MetricCard label="SAVINGS RATE" value={current.savings_rate_percent + "%"} subtext={`${formatCurrency(current.savings_contributions)} contributed`} />
      <MetricCard label="NET CASH FLOW" value={formatCurrency(current.net_cash_flow)} subtext="After expenses and savings; transfers excluded" />
    </div>

    <div className="analytics-grid">
      <section className="panel analytics-panel category-panel"><div className="panel-heading"><div><p className="eyebrow">EXPENSE OVERVIEW</p><h2>Spending by category</h2></div><strong className="panel-total">{formatCurrency(current.expenses)}</strong></div><CategoryDonut summary={current} /></section>
      <section className="panel analytics-panel trend-panel"><div className="panel-heading"><div><p className="eyebrow">DAILY ACTIVITY</p><h2>Expense trend</h2></div><span className="select-chip">{currentPeriod.label}</span></div><SpendingTrendChart summary={current} /><div className="comparison-caption"><span>Previous month</span><strong>{formatCurrency(previous.expenses)}</strong></div></section>
    </div>

    <div className="analytics-grid">
      <section className="panel analytics-panel"><div className="panel-heading"><div><p className="eyebrow">PERIOD COMPARISON</p><h2>{currentPeriod.label} vs {previousPeriod.label}</h2></div><span className="comparison-tag">{expenseChange.percent === null ? "New period" : `${Math.abs(expenseChange.percent).toFixed(0)}% ${expenseChange.percent > 0 ? "higher" : expenseChange.percent < 0 ? "lower" : "unchanged"}`}</span></div><div className="period-comparison"><div><span>{previousPeriod.label}</span><i><b style={{ width: barWidth(previousExpenseMinor) }} /></i><strong>{formatCurrency(previous.expenses)}</strong></div><div><span>{currentPeriod.label}</span><i><b className="comparison-current" style={{ width: barWidth(currentExpenseMinor) }} /></i><strong>{formatCurrency(current.expenses)}</strong></div></div></section>
      <section className="panel analytics-panel"><div className="panel-heading"><div><p className="eyebrow">INCOME SOURCES</p><h2>Where income came from</h2></div><span className="panel-total">{formatCurrency(current.income)}</span></div>{current.income_by_source.length ? <div className="plain-list">{current.income_by_source.map((item) => <Link className="plain-list-row list-row-link" href={`/transactions?source=${encodeURIComponent(item.source)}`} key={item.source}><span>{item.source}</span><strong>{formatCurrency(item.amount)}</strong></Link>)}</div> : <EmptyLine message={`No income recorded this ${currentPeriod.label.toLowerCase()}.`} />}</section>
    </div>

    <div className="analytics-grid">
      <section className="panel analytics-panel"><div className="panel-heading"><div><p className="eyebrow">CATEGORY MOVEMENT</p><h2>Changes from last month</h2></div><Link className="text-link" href="/transactions">View ledger <ArrowRight size={13} /></Link></div>{categoryChanges.length ? <div className="plain-list">{categoryChanges.slice(0, 6).map((item) => <Link className="plain-list-row list-row-link" href={item.category_id ? `/transactions?category=${encodeURIComponent(item.category_id)}` : "/transactions"} key={item.category_id ?? item.category_name}><span>{item.category_name}</span><strong className={item.delta > 0n ? "negative-value" : "positive-value"}>{item.delta > 0n ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{item.delta > 0n ? "+" : "−"}{formatCurrency(fromMinorUnits(item.delta > 0n ? item.delta : -item.delta))}</strong></Link>)}</div> : <EmptyLine message="Category changes appear after there are two periods of activity." />}</section>
      <section className="panel analytics-panel"><div className="panel-heading"><div><p className="eyebrow">PURCHASE PATTERNS</p><h2>Frequently recorded items</h2></div></div>{frequentItems.length ? <div className="plain-list">{frequentItems.map((item) => <Link className="plain-list-row list-row-link" href={`/transactions?item=${encodeURIComponent(item.item)}`} key={item.item}><span>{item.item}</span><strong>{item.count} {item.count === 1 ? "purchase" : "purchases"}</strong></Link>)}</div> : <EmptyLine message="Add item names to transactions to see purchase frequency." />}{current.highest_expense && <Link className="largest-expense" href={`/transactions?q=${encodeURIComponent(current.highest_expense.description)}`}><span><small>Largest individual expense</small><strong>{current.highest_expense.description}</strong></span><b>{formatCurrency(current.highest_expense.amount)} <ArrowRight size={13} /></b></Link>}</section>
    </div>

    <section className="panel analytics-panel business-panel"><div className="panel-heading"><div><p className="eyebrow">PERSONAL & BUSINESS</p><h2>Business overview · {currentPeriod.label}</h2></div><span className="business-badge"><BriefcaseBusiness size={13} /> Business</span></div><div className="business-metrics"><MetricInline label="Revenue" value={formatCurrency(current.business_revenue)} /><MetricInline label="Expenses" value={formatCurrency(current.business_expenses)} /><MetricInline label="Gross profit" value={formatCurrency(current.business_gross_profit)} /><MetricInline label="Year to date" value={formatCurrency(year.business_gross_profit)} /></div><p className="business-note"><CircleDollarSign size={14} /> Business revenue is shown separately and is not treated as personal profit.</p></section>
  </div>;
}

function MetricCard({ label, value, change, positiveWhenIncrease, subtext }: { label: string; value: string; change?: number | null; positiveWhenIncrease?: boolean; subtext?: string }) {
  const changeLabel = change == null ? null : `${change > 0 ? "↑" : change < 0 ? "↓" : "→"} ${Math.abs(change).toFixed(0)}% vs last month`;
  const isPositive = positiveWhenIncrease ? (change ?? 0) >= 0 : (change ?? 0) <= 0;
  return <section className="panel metric-card"><p className="eyebrow">{label}</p><strong className="metric-value">{value}</strong>{changeLabel ? <span className={`metric-change ${isPositive ? "positive-value" : "negative-value"}`}>{changeLabel}</span> : <span className="metric-subtext">{subtext ?? "No comparison available yet"}</span>}</section>;
}

function MetricInline({ label, value }: { label: string; value: string }) { return <div><span>{label}</span><strong>{value}</strong></div>; }
function EmptyLine({ message }: { message: string }) { return <div className="compact-empty">{message}</div>; }

function AnalyticsUnavailable() { return <div className="page-stack"><div className="page-heading"><div><p className="eyebrow">MONEY INSIGHTS</p><h1>Analytics</h1><p className="muted">Your analytics are calculated from saved financial records.</p></div></div><section className="panel module-empty"><span className="empty-icon"><ArrowUpRight size={19} /></span><h2>Analytics will appear here</h2><p>Connect your database and record transactions to see accurate category, income, spending, and business summaries.</p><Link className="button button-outline" href="/transactions">Open transactions <ArrowRight size={15} /></Link></section></div>; }
