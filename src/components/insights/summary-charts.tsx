"use client";

import { useState } from "react";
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

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const clampedEnd = Math.min(endAngle, startAngle + 359.999);
  const startRad = ((startAngle - 90) * Math.PI) / 180;
  const endRad = ((clampedEnd - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);
  const largeArc = clampedEnd - startAngle > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`;
}

export function CategoryDonut({ summary }: { summary: PeriodSummary | null }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const raw = summary?.expenses_by_category ?? [];
  const allCategories = raw.map((item) => ({ ...item, minor: toMinorUnits(item.amount) ?? 0n })).filter((item) => item.minor > 0n);
  const categories = allCategories.slice(0, 6);
  const otherTotal = allCategories.slice(6).reduce((sum, item) => sum + item.minor, 0n);
  if (otherTotal > 0n) categories.push({ category_id: null, category_name: "Other categories", amount: fromMinorUnits(otherTotal), minor: otherTotal });
  const total = allCategories.reduce((sum, item) => sum + item.minor, 0n);

  const cx = 80, cy = 80, radius = 62, stroke = 22;
  let currentAngle = 0;
  const arcs = categories.map((item, index) => {
    const percent = ratioPercent(item.minor, total);
    const sweep = (percent / 100) * 360;
    const startAngle = currentAngle;
    currentAngle += sweep;
    return { ...item, index, percent, startAngle, sweep, color: palette[index % palette.length] };
  });

  const centerLabel = hoveredIndex !== null && arcs[hoveredIndex]
    ? { name: arcs[hoveredIndex].category_name, value: formatCurrency(arcs[hoveredIndex].amount) }
    : { name: "Total", value: formatCurrency(fromMinorUnits(total)) };

  return <div className="category-visual">
    <div className="donut-wrap" role="img" aria-label="Expense split by category">
      <svg viewBox="0 0 160 160" className="donut-svg">
        {!arcs.length && <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#f0e7e0" strokeWidth={stroke} />}
        {arcs.map((arc) => (
          <path
            key={arc.category_id ?? arc.category_name}
            d={describeArc(cx, cy, radius, arc.startAngle + 0.6, arc.startAngle + arc.sweep - 0.6)}
            fill="none"
            stroke={arc.color}
            strokeWidth={hoveredIndex === arc.index ? stroke + 5 : stroke}
            strokeLinecap="round"
            style={{ transition: "stroke-width .18s ease, opacity .18s ease", opacity: hoveredIndex !== null && hoveredIndex !== arc.index ? 0.45 : 1, cursor: "pointer" }}
            onMouseEnter={() => setHoveredIndex(arc.index)}
            onMouseLeave={() => setHoveredIndex(null)}
          />
        ))}
        <text x={cx} y={cy - 6} textAnchor="middle" fill="#29211d" fontSize="10" fontWeight="700" style={{ pointerEvents: "none" }}>{centerLabel.name.length > 14 ? centerLabel.name.slice(0, 13) + "…" : centerLabel.name}</text>
        <text x={cx} y={cy + 10} textAnchor="middle" fill="#897970" fontSize="9" style={{ pointerEvents: "none" }}>{centerLabel.value}</text>
      </svg>
    </div>
    <div className="category-legend">{categories.map((item, index) => <Link className={`category-legend-row${hoveredIndex === index ? " legend-row-active" : ""}`} key={item.category_id ?? item.category_name} href={item.category_id ? `/transactions?category=${encodeURIComponent(item.category_id)}` : "/transactions"} onMouseEnter={() => setHoveredIndex(index)} onMouseLeave={() => setHoveredIndex(null)}><span className="legend-dot" style={{ backgroundColor: palette[index % palette.length] }} /><span className="legend-name">{item.category_name}</span><strong>{formatCurrency(item.amount)}</strong><small>{ratioPercent(item.minor, total).toFixed(0)}%</small></Link>)}{!categories.length && <p className="muted">Category details appear after expenses are recorded.</p>}</div>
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

