import { z } from "zod";

export const periodSummarySchema = z.object({
  transaction_count: z.number().int().nonnegative(),
  income: z.string(), expenses: z.string(), refunds: z.string(), savings_contributions: z.string(), transfers: z.string(),
  net_cash_flow: z.string(), savings_rate_percent: z.string(),
  expenses_by_category: z.array(z.object({ category_id: z.string().uuid().nullable(), category_name: z.string(), amount: z.string() })),
  income_by_source: z.array(z.object({ source: z.string(), amount: z.string() })),
  highest_expense: z.object({ id: z.string().uuid(), description: z.string(), amount: z.string(), transaction_date: z.string() }).nullable(),
  most_frequent_items: z.array(z.object({ item: z.string(), count: z.number().int().nonnegative() })),
  daily_expense_trend: z.array(z.object({ date: z.string(), amount: z.string() })),
  business_revenue: z.string(), business_expenses: z.string(), business_gross_profit: z.string(),
}).strict();

export type PeriodSummary = z.infer<typeof periodSummarySchema>;

export function parsePeriodSummary(value: unknown): PeriodSummary | null {
  const parsed = periodSummarySchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
