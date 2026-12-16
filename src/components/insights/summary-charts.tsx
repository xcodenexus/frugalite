import Link from "next/link";
import { formatCurrency, fromMinorUnits, toMinorUnits } from "@/lib/finance/money";
import type { PeriodSummary } from "@/lib/finance/period-summary";

const palette = ["#a84317", "#e5743b", "#d8996d", "#edc6a7", "#815b49", "#c75d34", "#b6927d"];

function ratioPercent(value: bigint, total: bigint): number {
  if (value <= 0n || total <= 0n) return 0;
  const basisPoints = (value * 10000n + total / 2n) / total;
  return Number(basisPoints) / 100;
}

export function SpendingTrendChart({ summary }: { summary: PeriodSummary | null }) {
  const rows = summary?.daily_expense_trend ?? [];
  if (!rows.length) return <div className="chart-empty-state"><span>No spending activity in this period.</span></div>;
  const values = rows.map((row) => toMinorUnits(row.amount) ?? 0n);
  const maximum = values.reduce((value, item) => item > value ? item : value, values[0]);
  const minimum = values.reduce((value, item) => item < value ? item : value, values[0]);
  const range = maximum - minimum;
  const coordinates = values.map((value, index) => {
    const x = rows.length === 1 ? 150 : 12 + index * (276 / (rows.length - 1));
    const normalized = range === 0n ? 0.5 : Number(((value - minimum) * 10000n) / range) / 10000;
    const y = 116 - normalized * 94;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const firstDate = rows[0]?.date;
  const lastDate = rows.at(-1)?.date;
  return <div className="trend-chart-wrap">
    <svg className="trend-chart" viewBox="0 0 300 140" role="img" aria-label="Recorded daily spending trend">
      <line x1="10" y1="22" x2="290" y2="22" className="chart-guide" />
      <line x1="10" y1="68" x2="290" y2="68" className="chart-guide" />
      <line x1="10" y1="116" x2="290" y2="116" className="chart-guide" />
      <polyline points={coordinates.join(" ")} className="trend-line" />
      {coordinates.filter((_, index) => index === coordinates.length - 1).map((point) => { const [cx, cy] = point.split(","); return <circle key={point} cx={cx} cy={cy} r="3.5" className="trend-dot" />; })}
    </svg>
    <div className="trend-axis"><span>{firstDate}</span><span>{lastDate}</span></div>
  </div>;
}

export function CategoryDonut({ summary }: { summary: PeriodSummary | null }) {
  const raw = summary?.expenses_by_category ?? [];
  const allCategories = raw.map((item) => ({ ...item, minor: toMinorUnits(item.amount) ?? 0n })).filter((item) => item.minor > 0n);
  const categories = allCategories.slice(0, 6);
  const otherTotal = allCategories.slice(6).reduce((sum, item) => sum + item.minor, 0n);
  if (otherTotal > 0n) categories.push({ category_id: null, category_name: "Other categories", amount: fromMinorUnits(otherTotal), minor: otherTotal });
  const total = allCategories.reduce((sum, item) => sum + item.minor, 0n);
  const parts = categories.map((item, index) => {
    const percent = ratioPercent(item.minor, total);
    const start = categories.slice(0, index).reduce((sum, previous) => sum + ratioPercent(previous.minor, total), 0);
    return `${palette[index % palette.length]} ${start}% ${start + percent}%`;
  });
  const background = parts.length ? `conic-gradient(${parts.join(",")})` : "#f0e7e0";
  return <div className="category-visual">
    <div className="donut" style={{ background }} role="img" aria-label="Expense split by category"><span /></div>
    <div className="category-legend">{categories.map((item, index) => <Link className="category-legend-row" key={item.category_id ?? item.category_name} href={item.category_id ? `/transactions?category=${encodeURIComponent(item.category_id)}` : "/transactions"}><span className="legend-dot" style={{ backgroundColor: palette[index % palette.length] }} /><span className="legend-name">{item.category_name}</span><strong>{formatCurrency(item.amount)}</strong><small>{ratioPercent(item.minor, total).toFixed(0)}%</small></Link>)}{!categories.length && <p className="muted">Category details appear after expenses are recorded.</p>}</div>
  </div>;
}

export function ComparisonBars({ current, previous, currentLabel, previousLabel }: { current: string; previous: string; currentLabel: string; previousLabel: string }) {
  const currentValue = toMinorUnits(current) ?? 0n;
  const previousValue = toMinorUnits(previous) ?? 0n;
  const maximum = currentValue > previousValue ? currentValue : previousValue;
  const width = (value: bigint) => maximum <= 0n ? 0 : Math.max(3, Number((value * 10000n) / maximum) / 100);
  return <div className="comparison-bars">
    {[{ label: previousLabel, value: previousValue, current: false }, { label: currentLabel, value: currentValue, current: true }].map((row) => <div className="comparison-row" key={row.label}><span>{row.label}</span><div className="comparison-track"><i className={row.current ? "comparison-current" : ""} style={{ width: `${width(row.value)}%` }} /></div><strong>{formatCurrency(fromMinorUnits(row.value))}</strong></div>)}
  </div>;
}

export function amountChange(current: string, previous: string): { amount: bigint; percent: number | null } {
  const currentValue = toMinorUnits(current) ?? 0n;
  const previousValue = toMinorUnits(previous) ?? 0n;
  if (previousValue <= 0n) return { amount: currentValue - previousValue, percent: null };
  const signed = currentValue - previousValue;
  const absolutePercent = Number((signed < 0n ? -signed : signed) * 10000n / previousValue) / 100;
  return { amount: signed, percent: signed < 0n ? -absolutePercent : absolutePercent };
}
