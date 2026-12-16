"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, useTransition } from "react";
import { generateRecap, RecapResult } from "@/app/(app)/recaps/actions";
import { getMonthPeriod, getWeekPeriod } from "@/lib/finance/date-period";
import { formatCurrency } from "@/lib/finance/money";
import { parsePeriodSummary } from "@/lib/finance/period-summary";

type Report = { period: "week" | "month"; period_start: string; period_end: string; narrative: string; metrics: Record<string, unknown>; generated_at: string };
type Summary = ReturnType<typeof parsePeriodSummary>;

export function RecapsManager({ today, monthStart, weekStart, reports = [], live = { month: null, week: null }, dataError }: {
  today: string; monthStart: string; weekStart: string; reports?: Report[];
  live?: { month: Summary; week: Summary }; dataError: boolean;
}) {
  const router = useRouter();
  const [type, setType] = useState<"week" | "month">("month");
  const [start, setStart] = useState(monthStart);
  const [result, setResult] = useState<RecapResult | null>(null);
  const [pending, transition] = useTransition();
  const selected = reports.find((report) => report.period === type && report.period_start === start);
  const metrics = selected ? parsePeriodSummary(selected.metrics.current) : type === "month" && start === monthStart ? live.month : type === "week" && start === weekStart ? live.week : null;
  const currentStart = type === "month" ? monthStart : weekStart;
  const periodEnd = start === currentStart ? today : type === "month"
    ? new Date(Date.UTC(Number(start.slice(0, 4)), Number(start.slice(5, 7)), 0)).toISOString().slice(0, 10)
    : new Date(Date.parse(`${start}T00:00:00.000Z`) + 6 * 86400000).toISOString().slice(0, 10);
  const periodLabel = type === "month"
    ? new Intl.DateTimeFormat("en-NG", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${start}T00:00:00.000Z`))
    : `Week of ${start}`;
  const priorStart = type === "month" ? getMonthPeriod(start, -1).start : getWeekPeriod(start, -1).start;

  function switchType(next: "week" | "month") { setType(next); setStart(next === "month" ? monthStart : weekStart); setResult(null); }
  function create() {
    transition(async () => {
      const response = await generateRecap(type, start);
      setResult(response);
      if (response.ok) router.refresh();
    });
  }

  return <div className="page-stack">
    <div className="page-heading"><div><p className="eyebrow">YOUR MONEY, IN CONTEXT</p><h1>Financial recaps</h1><p className="muted">Review verified activity and practical observations for each period.</p></div></div>
    {dataError && <p className="form-message form-error" role="status">Some recap data could not be loaded. Refresh to try again.</p>}
    {result && <p className={`form-message ${result.ok ? "form-success" : "form-error"}`} role="status">{result.message}</p>}
    <section className="panel recap-panel">
      <div className="panel-heading"><div><p className="eyebrow">REPORT PERIOD</p><h2>{periodLabel} {type === "month" ? "overview" : "recap"}</h2></div><div className="recap-controls"><div className="recap-switch" role="group" aria-label="Recap period"><button type="button" aria-pressed={type === "week"} onClick={() => switchType("week")}>Weekly</button><button type="button" aria-pressed={type === "month"} onClick={() => switchType("month")}>Monthly</button></div><button className="button button-outline" type="button" disabled={pending || start === currentStart} onClick={() => { setStart(currentStart); setResult(null); }}>Current</button></div></div>
      <div className="recap-navigation"><button type="button" className="button button-outline" onClick={() => { setStart(priorStart); setResult(null); }}>← Previous</button><span>{start} – {periodEnd}</span><button type="button" className="button button-outline" disabled={start >= currentStart || pending} onClick={() => { setStart(type === "month" ? getMonthPeriod(start, 1).start : getWeekPeriod(start, 1).start); setResult(null); }}>Next →</button></div>
      {selected?.narrative && <article className="recap-narrative"><p className="eyebrow">OBSERVATIONS</p>{selected.narrative.split("\n").map((line, index) => <p key={index}>{line}</p>)}</article>}
      {metrics ? <>
        <div className="recap-metrics"><Metric label="Income" value={metrics.income} /><Metric label="Expenses" value={metrics.expenses} /><Metric label="Net cash flow" value={metrics.net_cash_flow} /><Metric label="Savings contributions" value={metrics.savings_contributions} /></div>
        <div className="recap-breakdowns"><Breakdown title="Spending categories" rows={metrics.expenses_by_category.map((row) => ({ name: row.category_name, amount: row.amount }))} /><Breakdown title="Income sources" rows={metrics.income_by_source.map((row) => ({ name: row.source_name, amount: row.amount }))} /></div>
        <div className="recap-actions"><span>{selected ? `Generated ${new Date(selected.generated_at).toLocaleDateString("en-NG")}` : "Figures come from your recorded transactions."}</span><div className="recap-buttons"><Link className="button button-outline" href={`/recaps/export?type=${type}&start=${start}`}>Download CSV</Link><button className="button button-primary" type="button" disabled={pending || start > today} onClick={create}>{pending ? "Preparing recap…" : selected ? "Refresh recap" : "Generate observations"}</button></div></div>
      </> : <div className="planning-empty"><strong>No verified figures for this period</strong><span>Add transactions for the selected period, or choose the current period.</span></div>}
    </section>
    {reports.length > 0 && <section className="panel planning-panel"><div className="panel-heading"><div><p className="eyebrow">SAVED REPORTS</p><h2>Recent recaps</h2></div></div><div className="recap-report-list">{reports.map((report) => <button className="recap-report-link" type="button" key={`${report.period}-${report.period_start}`} onClick={() => { setType(report.period); setStart(report.period_start); setResult(null); }}><span><strong>{report.period === "week" ? "Weekly" : "Monthly"} recap</strong><small>{report.period_start} – {report.period_end}</small></span><span>{new Date(report.generated_at).toLocaleDateString("en-NG")}</span></button>)}</div></section>}
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <article className="recap-metric"><span>{label}</span><strong>{formatCurrency(value)}</strong></article>;
}

function Breakdown({ title, rows }: { title: string; rows: { name: string; amount: string }[] }) {
  return <section className="recap-breakdown"><h3>{title}</h3>{rows.length ? rows.slice(0, 8).map((row) => <div className="recap-breakdown-row" key={row.name}><span>{row.name}</span><strong>{formatCurrency(row.amount)}</strong></div>) : <p className="muted">No records in this period.</p>}</section>;
}
