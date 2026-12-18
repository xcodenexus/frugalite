"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDayPeriod, getMonthPeriod, getWeekPeriod, getYearPeriod, getLagosToday } from "@/lib/finance/date-period";
import { parsePeriodSummary } from "@/lib/finance/period-summary";
import { toMinorUnits } from "@/lib/finance/money";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { generateRecapNarrative } from "@/server/ai/service";

export type RecapResult = { ok: boolean; message: string };

type PeriodType = "day" | "week" | "month" | "year";

function getSelectedPeriod(type: PeriodType, start: string, today: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || start.startsWith("0000")) return null;
  const date = new Date(`${start}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== start || start > today) return null;

  if (type === "day") {
    return { start, end: start, label: getDayPeriod(today, 0).start === start ? "Today" : start };
  }
  if (type === "year") {
    if (start.slice(5) !== "01-01") return null;
    const yearPeriod = getYearPeriod(today, Number(start.slice(0, 4)) - date.getUTCFullYear());
    return { start, end: yearPeriod.start === start ? yearPeriod.end : `${start.slice(0, 4)}-12-31`, label: start.slice(0, 4) };
  }
  if (type === "month") {
    if (!/^\d{4}-\d{2}-01$/.test(start)) return null;
    const offset = (Number(start.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(start.slice(5, 7)) - Number(today.slice(5, 7));
    const period = getMonthPeriod(today, offset);
    return { start, end: period.start === start ? period.end : new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).toISOString().slice(0, 10), label: period.label };
  }
  if (getWeekPeriod(start, 0).start !== start) return null;
  const currentWeek = getWeekPeriod(today, 0);
  const end = start === currentWeek.start ? today : new Date(date.getTime() + 6 * 86400000).toISOString().slice(0, 10);
  return { start, end, label: start === currentWeek.start ? "This week" : "Week of " + start };
}

function previousPeriod(type: PeriodType, selectedStart: string) {
  if (type === "day") return getDayPeriod(selectedStart, -1).start;
  if (type === "year") return getYearPeriod(selectedStart, -1).start;
  if (type === "week") return new Date(new Date(`${selectedStart}T00:00:00.000Z`).getTime() - 7 * 86400000).toISOString().slice(0, 10);
  const date = new Date(`${selectedStart}T00:00:00.000Z`);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1, 1)).toISOString().slice(0, 10);
}

function narrativeFallback(current: NonNullable<ReturnType<typeof parsePeriodSummary>>, previous: NonNullable<ReturnType<typeof parsePeriodSummary>>) {
  const top = current.expenses_by_category[0];
  const observations: string[] = [];
  if (top) observations.push(`${top.category_name} was the highest recorded spending category.`);
  if (!top) observations.push("No expenses were recorded for this period.");
  const currentExpense = toMinorUnits(current.expenses) ?? 0n;
  const previousExpense = toMinorUnits(previous.expenses) ?? 0n;
  if (currentExpense > previousExpense) observations.push("Recorded spending was higher than in the previous period.");
  else if (currentExpense < previousExpense) observations.push("Recorded spending was lower than in the previous period.");
  const recommendations = top ? ["Review whether your largest spending category still fits your current priorities."] : [];
  return { observations, recommendations };
}

export async function generateRecap(typeInput: string, startInput: string): Promise<RecapResult> {
  const type = z.enum(["day", "week", "month", "year"]).safeParse(typeInput);
  const start = z.string().max(10).safeParse(startInput);
  if (!type.success || !start.success) return { ok: false, message: "Choose a valid reporting period." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Connect Supabase to generate a recap." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Your session ended. Sign in again." };
  const today = getLagosToday();
  const selected = getSelectedPeriod(type.data, start.data, today);
  if (!selected) return { ok: false, message: "That reporting period is invalid." };
  const priorStart = previousPeriod(type.data, selected.start);
  const previous = getSelectedPeriod(type.data, priorStart, today);
  if (!previous) return { ok: false, message: "The previous comparison period is invalid." };
  const [currentResult, previousResult] = await Promise.all([
    supabase.rpc("get_financial_period_summary_v2", { p_start: selected.start, p_end: selected.end }),
    supabase.rpc("get_financial_period_summary_v2", { p_start: previous.start, p_end: previous.end }),
  ]);
  const current = parsePeriodSummary(currentResult.data);
  const previousSummary = parsePeriodSummary(previousResult.data);
  if (currentResult.error || previousResult.error || !current || !previousSummary) return { ok: false, message: "We couldn’t retrieve verified figures for this recap." };

  const rate = await supabase.rpc("consume_ai_request");
  const ai = !rate.error && rate.data ? await generateRecapNarrative({ verifiedFacts: { period: selected, previousPeriod: previous, current, previous: previousSummary } }) : null;
  const narrative = ai?.ok ? ai.value : narrativeFallback(current, previousSummary);
  const safeItems = [...narrative.observations, ...narrative.recommendations].filter((item) => !/[₦]|\bNGN\b|\b\d/.test(item));
  const cleanNarrative = safeItems.length ? safeItems.join("\n") : "Review the verified figures and category breakdown below for this period.";
  const metrics = { period: selected, previous_period: previous, current, previous: previousSummary };
  const { error } = await supabase.from("recap_reports").upsert({
    user_id: user.id,
    period: type.data,
    period_start: selected.start,
    period_end: selected.end,
    metrics,
    narrative: cleanNarrative,
    generated_at: new Date().toISOString(),
  }, { onConflict: "user_id,period,period_start" });
  if (error) return { ok: false, message: "We couldn’t save the recap. Your verified figures are still available." };
  revalidatePath("/recaps");
  revalidatePath("/", "layout");
  return { ok: true, message: ai?.ok ? "Your recap is ready." : "Your verified recap is ready. AI observations are unavailable right now." };
}
