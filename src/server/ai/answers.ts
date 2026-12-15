import "server-only";
import { formatCurrency } from "@/lib/finance/money";
import type { ReportingPeriod } from "@/lib/finance/date-period";

export type VerifiedPeriodSummary = {
  transaction_count: number;
  income: string;
  expenses: string;
  refunds: string;
  savings_contributions: string;
  transfers: string;
  net_cash_flow: string;
  savings_rate_percent: string;
  expenses_by_category: Array<{ category_id: string | null; category_name: string; amount: string }>;
  income_by_source: Array<{ source: string; amount: string }>;
  highest_expense: { id: string; description: string; amount: string; transaction_date: string } | null;
  most_frequent_items: Array<{ item: string; count: number }>;
  business_revenue: string;
  business_expenses: string;
  business_gross_profit: string;
};

export function answerFromVerifiedFacts(question: string, period: ReportingPeriod, facts: VerifiedPeriodSummary): string | null {
  const text = question.toLocaleLowerCase();
  const category = facts.expenses_by_category.find((item) => text.includes(item.category_name.toLocaleLowerCase()));

  if (/\b(what|which).*(category|expense).*(most|biggest|largest)|\b(biggest|largest|top).*(spending|expense|category)/i.test(question)) {
    const largest = facts.expenses_by_category[0];
    return largest
      ? `Your highest recorded spending category for ${period.label} was ${largest.category_name} at ${formatCurrency(largest.amount)}.`
      : `There are no recorded expenses for ${period.label}.`;
  }
  if (category && /\b(spent|spending|expense|cost|paid)\b/i.test(question)) {
    return `Your recorded ${category.category_name.toLocaleLowerCase()} spending for ${period.label} was ${formatCurrency(category.amount)}.`;
  }
  if (/\b(income|earned|earning|received|revenue)\b/i.test(question) && /\b(source|from|highest|most|which|who)\b/i.test(question)) {
    const source = facts.income_by_source[0];
    return source ? `${source.source} was your highest recorded income source for ${period.label}, at ${formatCurrency(source.amount)}.` : `There is no recorded income for ${period.label}.`;
  }
  if (/\b(income|earned|earning|received|revenue)\b/i.test(question)) return `Your recorded income for ${period.label} was ${formatCurrency(facts.income)}.`;
  if (/\b(saved|savings|contribution)\b/i.test(question)) return `Your recorded savings contributions for ${period.label} were ${formatCurrency(facts.savings_contributions)}.`;
  if (/\b(net cash flow|cash flow)\b/i.test(question)) return `Your net cash flow for ${period.label}, after expenses and savings contributions, was ${formatCurrency(facts.net_cash_flow)}.`;
  if (/\b(balance|available money|how much.*left)\b/i.test(question)) return "I can’t verify an available balance yet. Add reliable opening balances to your accounts to track that.";
  if (/\b(business|profit|gross)\b/i.test(question)) return `For ${period.label}, recorded business revenue was ${formatCurrency(facts.business_revenue)}, business expenses were ${formatCurrency(facts.business_expenses)}, and gross profit was ${formatCurrency(facts.business_gross_profit)}.`;
  if (/\b(biggest|largest|highest).*(purchase|expense|transaction)|\bmost expensive\b/i.test(question)) {
    return facts.highest_expense
      ? `Your largest recorded expense for ${period.label} was ${facts.highest_expense.description} at ${formatCurrency(facts.highest_expense.amount)}.`
      : `There are no recorded expenses for ${period.label}.`;
  }
  if (/\b(frequently|most often|purchased most|bought most)\b/i.test(question)) {
    const item = facts.most_frequent_items[0];
    return item ? `The most frequently recorded item for ${period.label} was ${item.item}, appearing ${item.count} times.` : `There are no named purchased items recorded for ${period.label}.`;
  }
  if (/\b(refund|refunded)\b/i.test(question)) return `Recorded refunds for ${period.label} totaled ${formatCurrency(facts.refunds)} and are subtracted from spending.`;
  if (/\b(transfer|transferred)\b/i.test(question)) return `You recorded ${formatCurrency(facts.transfers)} in internal transfers for ${period.label}. Transfers are excluded from income and expenses.`;
  if (/\b(spent|spending|expense|cost|paid)\b/i.test(question)) return `Your recorded spending for ${period.label}, after refunds, was ${formatCurrency(facts.expenses)}.`;
  return null;
}
