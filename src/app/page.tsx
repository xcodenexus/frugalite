import { ArrowDownLeft, ArrowUpRight, Eye, Plus, Sparkles } from "lucide-react";
import Link from "next/link";

export default function DashboardPage() {
  return (
    <div className="page-stack">
      <div className="page-heading dashboard-heading">
        <div>
          <p className="eyebrow">YOUR MONEY, IN ONE PLACE</p>
          <h1>Good morning</h1>
          <p className="muted">A clear view of your finances starts with your first entry.</p>
        </div>
        <div className="heading-actions">
          <button className="button button-quiet" type="button" aria-label="Balance visibility">
            <Eye size={17} />
          </button>
          <Link className="button button-primary" href="/transactions">
            <Plus size={17} /> Add transaction
          </Link>
        </div>
      </div>

      <section className="balance-card" aria-label="Financial overview">
        <div className="balance-topline"><span>RECORDED THIS MONTH</span><span className="currency-pill">NGN</span></div>
        <p className="balance-value">—</p>
        <p className="balance-note">Your overview will appear after you record transactions.</p>
        <div className="balance-stats">
          <div><span><ArrowDownLeft size={14} /> Income</span><strong>—</strong></div>
          <div><span><ArrowUpRight size={14} /> Expenses</span><strong>—</strong></div>
          <div><span><span className="tiny-spark">✳</span> Savings</span><strong>—</strong></div>
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="panel spending-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">YOUR ACTIVITY</p><h2>Spending over time</h2></div>
            <span className="select-chip">This month <span aria-hidden="true">⌄</span></span>
          </div>
          <div className="chart-empty" role="status">
            <div className="chart-grid-lines"><i /><i /><i /><i /></div>
            <div className="chart-empty-center"><span className="chart-icon"><ArrowUpRight size={20} /></span><strong>Your chart will take shape here</strong><span>Add transactions to see your spending trends.</span></div>
            <div className="chart-axis"><span>Start</span><span>Today</span></div>
          </div>
        </section>

        <section className="panel recent-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">LATEST ACTIVITY</p><h2>Recent transactions</h2></div>
            <Link className="text-link" href="/transactions">View all <span aria-hidden="true">→</span></Link>
          </div>
          <div className="empty-activity">
            <span className="empty-icon"><Sparkles size={19} /></span>
            <strong>No transactions yet</strong>
            <span>Start by adding income or an expense.</span>
            <Link href="/transactions" className="text-link">Record your first transaction <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </div>

      <section className="assistant-banner">
        <span className="assistant-mark"><Sparkles size={18} /></span>
        <div><strong>Prefer to tell us what happened?</strong><p>Describe a purchase or ask a question in a conversation.</p></div>
        <Link href="/assistant" className="button button-outline">Open assistant <span aria-hidden="true">→</span></Link>
      </section>
    </div>
  );
}
