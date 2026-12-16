import type { Metadata } from "next";
import { RecapsManager } from "@/components/recaps/recaps-manager";
import { getLagosToday, getMonthPeriod, getWeekPeriod } from "@/lib/finance/date-period";
import { parsePeriodSummary } from "@/lib/finance/period-summary";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Financial recaps" };

export default async function RecapsPage() {
  const supabase = await createSupabaseServerClient();
  const today = getLagosToday();
  const month = getMonthPeriod(today);
  const week = getWeekPeriod(today);
  if (!supabase) return <RecapsManager today={today} monthStart={month.start} weekStart={week.start} dataError />;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <RecapsManager today={today} monthStart={month.start} weekStart={week.start} dataError />;
  const [reports, monthly, weekly] = await Promise.all([
    supabase.from("recap_reports").select("period,period_start,period_end,narrative,metrics,generated_at").eq("user_id", user.id).order("period_start", { ascending: false }).limit(24),
    supabase.rpc("get_financial_period_summary_v2", { p_start: month.start, p_end: month.end }),
    supabase.rpc("get_financial_period_summary_v2", { p_start: week.start, p_end: week.end }),
  ]);
  return <RecapsManager
    today={today}
    monthStart={month.start}
    weekStart={week.start}
    reports={(reports.data ?? []).map((report) => ({ ...report, period: report.period as "week" | "month", metrics: report.metrics as Record<string, unknown> }))}
    live={{ month: parsePeriodSummary(monthly.data), week: parsePeriodSummary(weekly.data) }}
    dataError={Boolean(reports.error || monthly.error || weekly.error)}
  />;
}
