import { NextRequest, NextResponse } from "next/server";
import { getLagosToday, getWeekPeriod, getYearPeriod } from "@/lib/finance/date-period";
import { parsePeriodSummary } from "@/lib/finance/period-summary";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function csvCell(value: string | number) {
  let safe = String(value);
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(safe)) safe = `'${safe}`;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get("type");
  const start = request.nextUrl.searchParams.get("start") ?? "";
  const today = getLagosToday();
  const validTypes = ["day", "week", "month", "year"];
  if (!type || !validTypes.includes(type) || !validDate(start) || start > today) return NextResponse.json({ error: "Invalid reporting period." }, { status: 400 });
  const period = (() => {
    if (type === "day") return { start, end: start };
    if (type === "year") {
      if (start.slice(5) !== "01-01") return null;
      const yr = getYearPeriod(today, Number(start.slice(0, 4)) - new Date(`${today}T00:00:00.000Z`).getUTCFullYear());
      return { start, end: yr.start === start ? yr.end : `${start.slice(0, 4)}-12-31` };
    }
    if (type === "month") return start.endsWith("-01") ? { start, end: start.slice(0, 7) === today.slice(0, 7) ? today : new Date(Date.UTC(Number(start.slice(0, 4)), Number(start.slice(5, 7)), 0)).toISOString().slice(0, 10) } : null;
    return getWeekPeriod(start, 0).start === start ? { start, end: start === getWeekPeriod(today, 0).start ? today : new Date(Date.parse(`${start}T00:00:00.000Z`) + 6 * 86400000).toISOString().slice(0, 10) } : null;
  })();
  if (!period) return NextResponse.json({ error: "Invalid reporting period." }, { status: 400 });
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Data service is unavailable." }, { status: 503 });
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in to export a recap." }, { status: 401 });
  const { data, error } = await supabase.rpc("get_financial_period_summary_v2", { p_start: period.start, p_end: period.end });
  const summary = parsePeriodSummary(data);
  if (error || !summary) return NextResponse.json({ error: "Could not retrieve verified figures." }, { status: 503 });
  const rows: (string | number)[][] = [
    ["Frugalite financial recap", { day: "Daily", week: "Weekly", month: "Monthly", year: "Yearly" }[type] ?? type, period.start, period.end],
    [],
    ["Metric", "Amount (NGN)"],
    ["Income", summary.income], ["Expenses", summary.expenses], ["Refunds", summary.refunds],
    ["Savings contributions", summary.savings_contributions], ["Net cash flow", summary.net_cash_flow],
    ["Business revenue", summary.business_revenue], ["Business expenses", summary.business_expenses], ["Business gross profit", summary.business_gross_profit],
    [], ["Spending category", "Amount (NGN)"],
    ...summary.expenses_by_category.map((row) => [row.category_name, row.amount]),
    [], ["Income source", "Amount (NGN)"],
    ...summary.income_by_source.map((row) => [row.source, row.amount]),
  ];
  const body = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
  return new NextResponse(body, { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="frugalite-${type}-${period.start}.csv"`,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
  } });
}
