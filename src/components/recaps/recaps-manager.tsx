"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, useTransition } from "react";
import { generateRecap, RecapResult } from "@/app/(app)/recaps/actions";
import { getDayPeriod, getMonthPeriod, getWeekPeriod, getYearPeriod } from "@/lib/finance/date-period";
import { formatCurrency } from "@/lib/finance/money";
import { parsePeriodSummary } from "@/lib/finance/period-summary";

type PeriodType = "day" | "week" | "month" | "year";
type Report = { period: PeriodType; period_start: string; period_end: string; narrative: string; metrics: Record<string, unknown>; generated_at: string };
type Summary = ReturnType<typeof parsePeriodSummary>;

const periodLabels: Record<PeriodType, string> = { day: "Daily", week: "Weekly", month: "Monthly", year: "Yearly" };

function getPeriodStart(type: PeriodType, today: string): string {
  if (type === "day") return today;
  if (type === "week") return getWeekPeriod(today).start;
  if (type === "year") return getYearPeriod(today).start;
  return getMonthPeriod(today).start;
}

function navigatePeriod(type: PeriodType, current: string, direction: -1 | 1) {
  if (type === "day") return getDayPeriod(current, direction).start;
  if (type === "week") return getWeekPeriod(current, direction).start;
  if (type === "year") return getYearPeriod(current, direction).start;
  return getMonthPeriod(current, direction).start;
}

function computePeriodEnd(type: PeriodType, start: string, today: string, currentStart: string): string {
  if (start === currentStart) return today;
  if (type === "day") return start;
  if (type === "year") return `${start.slice(0, 4)}-12-31`;
  if (type === "month") return new Date(Date.UTC(Number(start.slice(0, 4)), Number(start.slice(5, 7)), 0)).toISOString().slice(0, 10);
  return new Date(Date.parse(`${start}T00:00:00.000Z`) + 6 * 86400000).toISOString().slice(0, 10);
}

function formatPeriodLabel(type: PeriodType, start: string): string {
  if (type === "day") {
    return new Intl.DateTimeFormat("en-NG", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${start}T00:00:00.000Z`));
  }
  if (type === "year") return start.slice(0, 4);
  if (type === "month") {
    return new Intl.DateTimeFormat("en-NG", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${start}T00:00:00.000Z`));
  }
  return `Week of ${start}`;
}

export function RecapsManager({ today, dayStart, monthStart, weekStart, yearStart, reports = [], live = { day: null, week: null, month: null, year: null }, dataError }: {
  today: string; dayStart: string; monthStart: string; weekStart: string; yearStart: string; reports?: Report[];
  live?: { day: Summary; week: Summary; month: Summary; year: Summary }; dataError: boolean;
}) {
  const router = useRouter();
  const [type, setType] = useState<PeriodType>("month");
  const [start, setStart] = useState(monthStart);
  const [result, setResult] = useState<RecapResult | null>(null);
  const [pending, transition] = useTransition();
  const selected = reports.find((report) => report.period === type && report.period_start === start);
  const currentStart = getPeriodStart(type, today);
  const metrics = selected ? parsePeriodSummary(selected.metrics.current) : start === currentStart ? live[type] : null;
  const periodEnd = computePeriodEnd(type, start, today, currentStart);
  const periodLabel = formatPeriodLabel(type, start);
  const priorStart = navigatePeriod(type, start, -1);

  function switchType(next: PeriodType) { setType(next); setStart(getPeriodStart(next, today)); setResult(null); }
  function create() {
    transition(async () => {
      try {
        const response = await generateRecap(type, start);
        setResult(response);
        if (response.ok) router.refresh();
      } catch (_e) {
        setResult({ ok: false, message: "Something went wrong. Please try again." });
      }
    });
  }

  return <div className="page-stack">
    <div className="page-heading"><div><p className="eyebrow">YOUR MONEY, IN CONTEXT</p><h1>Financial recaps</h1><p className="muted">Review verified activity and practical observations for each period.</p></div></div>
    {dataError && <p className="form-message form-error" role="status">Some recap data could not be loaded. Refresh to try again.</p>}
    {result && <p className={`form-message ${result.ok ? "form-success" : "form-error"}`} role="status">{result.message}</p>}
    <section className="panel recap-panel">
      <div className="panel-heading"><div><p className="eyebrow">REPORT PERIOD</p><h2>{periodLabel} {type === "month" ? "overview" : "recap"}</h2></div><div className="recap-controls"><div className="recap-switch" role="group" aria-label="Recap period">{(["day", "week", "month", "year"] as const).map((p) => <button key={p} type="button" aria-pressed={type === p} onClick={() => switchType(p)}>{periodLabels[p]}</button>)}</div><button className="button button-outline" type="button" disabled={pending || start === currentStart} onClick={() => { setStart(currentStart); setResult(null); }}>Current</button></div></div>
      <div className="recap-navigation"><button type="button" className="button button-outline" onClick={() => { setStart(priorStart); setResult(null); }}>← Previous</button><span>{start}{type !== "day" ? ` – ${periodEnd}` : ""}</span><button type="button" className="button button-outline" disabled={start >= currentStart || pending} onClick={() => { setStart(navigatePeriod(type, start, 1)); setResult(null); }}>Next →</button></div>
      {selected?.narrative && <article className="recap-narrative"><p className="eyebrow">OBSERVATIONS</p>{selected.narrative.split("\n").map((line, index) => <p key={index}>{line}</p>)}</article>}
      {metrics ? <>
        <div className="recap-metrics"><Metric label="Income" value={metrics.income} /><Metric label="Expenses" value={metrics.expenses} /><Metric label="Net cash flow" value={metrics.net_cash_flow} /><Metric label="Savings contributions" value={metrics.savings_contributions} /></div>
        <div className="recap-breakdowns"><Breakdown title="Spending categories" rows={metrics.expenses_by_category.map((row) => ({ name: row.category_name, amount: row.amount }))} /><Breakdown title="Income sources" rows={metrics.income_by_source.map((row) => ({ name: row.source, amount: row.amount }))} /></div>
        <div className="recap-actions"><span>{selected ? `Generated ${new Date(selected.generated_at).toLocaleDateString("en-NG")}` : "Figures come from your recorded transactions."}</span><div className="recap-buttons"><Link className="button button-outline" href={`/recaps/export?type=${type}&start=${start}`}>Download CSV</Link><button className="button button-primary" type="button" disabled={pending || start > today} onClick={create}>{pending ? "Preparing recap…" : selected ? "Refresh recap" : "Generate observations"}</button></div></div>
      </> : <div className="planning-empty"><strong>No verified figures for this period</strong><span>Add transactions for the selected period, or choose the current period.</span></div>}
    </section>
    {reports.length > 0 && <section className="panel planning-panel"><div className="panel-heading"><div><p className="eyebrow">SAVED REPORTS</p><h2>Recent recaps</h2></div></div><div className="recap-report-list">{reports.map((report) => <button className="recap-report-link" type="button" key={`${report.period}-${report.period_start}`} onClick={() => { setType(report.period); setStart(report.period_start); setResult(null); }}><span><strong>{periodLabels[report.period]} recap</strong><small>{report.period_start} – {report.period_end}</small></span><span>{new Date(report.generated_at).toLocaleDateString("en-NG")}</span></button>)}</div></section>}
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <article className="recap-metric"><span>{label}</span><strong>{formatCurrency(value)}</strong></article>;
}

function Breakdown({ title, rows }: { title: string; rows: { name: string; amount: string }[] }) {
  return <section className="recap-breakdown"><h3>{title}</h3>{rows.length ? rows.slice(0, 8).map((row) => <div className="recap-breakdown-row" key={row.name}><span>{row.name}</span><strong>{formatCurrency(row.amount)}</strong></div>) : <p className="muted">No records in this period.</p>}</section>;
}
