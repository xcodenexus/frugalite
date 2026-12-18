import type { Metadata } from "next";
import { RecapsManager } from "@/components/recaps/recaps-manager";
import { getDayPeriod, getLagosToday, getMonthPeriod, getWeekPeriod, getYearPeriod } from "@/lib/finance/date-period";
import { parsePeriodSummary } from "@/lib/finance/period-summary";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Financial recaps" };

export default async function RecapsPage() {
  const supabase = await createSupabaseServerClient();
  const today = getLagosToday();
  const day = getDayPeriod(today);
  const month = getMonthPeriod(today);
  const week = getWeekPeriod(today);
  const year = getYearPeriod(today);
  if (!supabase) return <RecapsManager today={today} dayStart={day.start} monthStart={month.start} weekStart={week.start} yearStart={year.start} dataError />;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <RecapsManager today={today} dayStart={day.start} monthStart={month.start} weekStart={week.start} yearStart={year.start} dataError />;
  const [reports, dailyResult, monthlyResult, weeklyResult, yearlyResult] = await Promise.all([
    supabase.from("recap_reports").select("period,period_start,period_end,narrative,metrics,generated_at").eq("user_id", user.id).order("period_start", { ascending: false }).limit(24),
    supabase.rpc("get_financial_period_summary_v2", { p_start: day.start, p_end: day.end }),
    supabase.rpc("get_financial_period_summary_v2", { p_start: month.start, p_end: month.end }),
    supabase.rpc("get_financial_period_summary_v2", { p_start: week.start, p_end: week.end }),
    supabase.rpc("get_financial_period_summary_v2", { p_start: year.start, p_end: year.end }),
  ]);
  return <RecapsManager
    today={today}
    dayStart={day.start}
    monthStart={month.start}
    weekStart={week.start}
    yearStart={year.start}
    reports={(reports.data ?? []).map((report) => ({ ...report, period: report.period as "day" | "week" | "month" | "year", metrics: report.metrics as Record<string, unknown> }))}
    live={{
      day: parsePeriodSummary(dailyResult.data),
      week: parsePeriodSummary(weeklyResult.data),
      month: parsePeriodSummary(monthlyResult.data),
      year: parsePeriodSummary(yearlyResult.data),
    }}
    dataError={Boolean(reports.error || dailyResult.error || monthlyResult.error || weeklyResult.error || yearlyResult.error)}
  />;
}
