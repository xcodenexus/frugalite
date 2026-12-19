import Link from "next/link";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, PiggyBank, Plus, Sparkles, TrendingUp } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getLagosToday, getMonthPeriod } from "@/lib/finance/date-period";
import { amountChange, formatCurrency } from "@/lib/finance/money";
import { parsePeriodSummary } from "@/lib/finance/period-summary";
import { SpendingTrendChart } from "@/components/insights/summary-charts";
import { DashboardAssistantWidget } from "@/components/assistant/dashboard-assistant-widget";

export async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <DashboardUnavailable />;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <DashboardUnavailable />;
  const aiConfigured = Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  let conversationId = "";
  let chatMessages: { id: string; role: "user" | "assistant"; content: string; metadata: unknown }[] = [];
  if (aiConfigured) {
    const { data: conversation } = await supabase.from("chat_conversations").select("id").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(1).maybeSingle();
    if (conversation) {
      conversationId = conversation.id;
      const { data: rows } = await supabase.from("chat_messages").select("id,role,content,metadata").eq("user_id", user.id).eq("conversation_id", conversation.id).order("created_at", { ascending: false }).limit(12);
      chatMessages = (rows ?? []).reverse().map((row) => ({ id: row.id, role: row.role as "user" | "assistant", content: row.content, metadata: row.metadata as unknown }));
    }
  }
  const today = getLagosToday();
  const currentPeriod = getMonthPeriod(today, 0);
  const previousPeriod = getMonthPeriod(today, -1);
  const [currentResult, previousResult, recentResult, categoriesResult] = await Promise.all([
    supabase.rpc("get_financial_period_summary_v2", { p_start: currentPeriod.start, p_end: currentPeriod.end }),
    supabase.rpc("get_financial_period_summary_v2", { p_start: previousPeriod.start, p_end: previousPeriod.end }),
    supabase.from("transactions").select("id,kind,amount,description,transaction_date,category_id").eq("user_id", user.id).neq("kind", "transfer").order("transaction_date", { ascending: false }).order("created_at", { ascending: false }).limit(5),
    supabase.from("categories").select("id,name"),
  ]);
  const current = parsePeriodSummary(currentResult.data);
  const previous = parsePeriodSummary(previousResult.data);
  const categoryNames = new Map((categoriesResult.data ?? []).map((item) => [item.id, item.name]));
  const recent = recentResult.data ?? [];
  const expensesChange = current && previous ? amountChange(current.expenses, previous.expenses) : null;
  const hasActivity = Boolean(current?.transaction_count);

  return <>
  <div className="page-stack">
    <div className="page-heading dashboard-heading">
      <div><p className="eyebrow">YOUR MONEY, IN ONE PLACE</p><h1>Welcome back</h1><p className="muted">Here’s your recorded activity for {currentPeriod.label}.</p></div>
      <div className="heading-actions"><Link className="button button-primary" href="/transactions"><Plus size={17} /> Add transaction</Link></div>
    </div>

    <section className="balance-card" aria-label="Monthly cash flow">
      <div className="balance-topline"><span>{currentPeriod.label.toUpperCase()}</span><span className="currency-pill">NGN</span></div>
      <div className="balance-hero">
        <div className="balance-hero-item">
          <span className="balance-hero-label"><ArrowDownLeft size={14} /> Total Income</span>
          <p className="balance-value positive-value">{current && hasActivity ? formatCurrency(current.income) : "—"}</p>
        </div>
        <div className="balance-hero-divider" />
        <div className="balance-hero-item">
          <span className="balance-hero-label">Net Cash Flow</span>
          <p className="balance-value">{current && hasActivity ? formatCurrency(current.net_cash_flow) : "—"}</p>
        </div>
      </div>
      <div className="balance-stats">
        <div><span><ArrowUpRight size={14} /> Expenses</span><strong>{current && hasActivity ? formatCurrency(current.expenses) : "—"}</strong></div>
        <div><span><PiggyBank size={14} className="savings-icon" /> Savings</span><strong>{current && hasActivity ? formatCurrency(current.savings_contributions) : "—"}</strong></div>
      </div>
    </section>

    {(!current || !previous) && <p className="form-message form-error" role="status">We couldn’t load every dashboard total. Refresh to try again.</p>}

    <div className="dashboard-grid">
      <section className="panel spending-panel">
        <div className="panel-heading"><div><p className="eyebrow">YOUR ACTIVITY</p><h2>Spending over time</h2></div><span className="select-chip">{currentPeriod.label}</span></div>
        <SpendingTrendChart summary={current} />
      </section>
      <section className="panel recent-panel">
        <div className="panel-heading"><div><p className="eyebrow">LATEST ACTIVITY</p><h2>Recent transactions</h2></div><Link className="text-link" href="/transactions">View all transactions <ArrowRight size={13} /></Link></div>
        {recentResult.error ? <div className="empty-activity"><strong>We couldn’t load your activity</strong><span>Refresh the page to try again.</span></div> : recent.length ? <div className="recent-list">{recent.map((transaction) => <Link className="recent-row" key={transaction.id} href="/transactions"><span className={`recent-kind kind-${transaction.kind}`}>{transaction.kind === "income" ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}</span><span className="recent-description"><strong>{transaction.description}</strong><small>{categoryNames.get(transaction.category_id ?? "") ?? "Uncategorized"} · {transaction.transaction_date}</small></span><b className={transaction.kind === "income" ? "positive-value" : "negative-value"}>{transaction.kind === "income" || transaction.kind === "refund" ? "+" : "−"}{formatCurrency(String(transaction.amount))}</b></Link>)}</div> : <div className="empty-activity"><span className="empty-icon"><Sparkles size={19} /></span><strong>No transactions yet</strong><span>Start by adding income or an expense.</span><Link href="/transactions" className="text-link">Record your first transaction <ArrowRight size={13} /></Link></div>}
      </section>
    </div>

    <div className="dashboard-lower-grid">
      <section className="panel insight-card"><div className="panel-heading"><div><p className="eyebrow">MONTHLY COMPARISON</p><h2>Spending vs {previousPeriod.label}</h2></div></div><div className="change-summary">{expensesChange?.percent === null || !expensesChange ? <span>Not enough recorded history to compare.</span> : <><strong className={expensesChange.amount > 0n ? "negative-value" : "positive-value"}>{expensesChange.amount > 0n ? "↑" : expensesChange.amount < 0n ? "↓" : "→"} {Math.abs(expensesChange.percent).toFixed(0)}%</strong><span>{expensesChange.amount > 0n ? "more" : expensesChange.amount < 0n ? "less" : "the same"} spending by recorded value</span></>}</div><div className="comparison-values"><span><small>{previousPeriod.label}</small><strong>{previous ? formatCurrency(previous.expenses) : "—"}</strong></span><span><small>{currentPeriod.label}</small><strong>{current ? formatCurrency(current.expenses) : "—"}</strong></span></div></section>
      <section className="panel insight-card"><div className="panel-heading"><div><p className="eyebrow">INCOME SOURCE</p><h2>Highest this month</h2></div></div>{current?.income_by_source[0] ? <div className="source-highlight"><span className="source-icon"><ArrowDownLeft size={16} /></span><div><strong>{current.income_by_source[0].source}</strong><small>Recorded income</small></div><b>{formatCurrency(current.income_by_source[0].amount)}</b></div> : <div className="compact-empty">No income recorded in {currentPeriod.label}.</div>}<Link className="text-link insight-link" href="/analytics">Explore analytics <ArrowRight size={13} /></Link></section>
    </div>

    {current && hasActivity && (current.expenses_by_category.length > 0 || current.highest_expense) && <section className="panel insight-card spending-insights-card">
      <div className="panel-heading"><div><p className="eyebrow">WHERE YOUR MONEY GOES</p><h2>Top spending · {currentPeriod.label}</h2></div><Link className="text-link" href="/analytics">Details <ArrowRight size={13} /></Link></div>
      {current.expenses_by_category.length > 0 && <div className="spending-top-list">{current.expenses_by_category.slice(0, 3).map((category, index) => <div className="spending-top-row" key={category.category_id ?? category.category_name}><span className="spending-top-rank">{index + 1}</span><span className="spending-top-name">{category.category_name}</span><strong>{formatCurrency(category.amount)}</strong></div>)}{current.expenses_by_category.length > 3 && <Link className="text-link spending-more-link" href="/analytics">+{current.expenses_by_category.length - 3} more categories <ArrowRight size={12} /></Link>}</div>}
      {current.highest_expense && <div className="spending-top-highlight"><span className="spending-top-highlight-icon"><TrendingUp size={14} /></span><div><small>Largest single expense</small><strong>{current.highest_expense.description}</strong></div><b>{formatCurrency(current.highest_expense.amount)}</b></div>}
    </section>}
  </div>
  <DashboardAssistantWidget aiConfigured={aiConfigured} conversationId={conversationId} initialMessages={chatMessages} />
  </>;
}

function DashboardUnavailable() {
  return <div className="page-stack"><div className="page-heading"><div><p className="eyebrow">YOUR MONEY, IN ONE PLACE</p><h1>Dashboard</h1><p className="muted">Connect your financial records to see verified totals.</p></div></div><section className="panel module-empty"><span className="empty-icon"><Sparkles size={19} /></span><h2>Your dashboard will appear here</h2><p>Set up Supabase, then add your first transaction. Frugalite calculates every total from saved records.</p><Link className="button button-outline" href="/transactions">Open transactions <ArrowRight size={15} /></Link></section></div>;
}
