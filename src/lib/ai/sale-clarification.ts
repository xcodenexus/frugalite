type SaleCandidate = {
  kind: string;
};

const saleLanguage = /\b(sold|sell|sale|resold|resale)\b/i;
const marginLanguage = /\b(profit|margin|cost|bought|purchase|paid for)\b/i;

/** Keep a sale's proceeds from being treated as profit when its context is unclear. */
export function needsSaleClarification(message: string, transactions: SaleCandidate[]): boolean {
  if (!saleLanguage.test(message) || !transactions.some((transaction) => transaction.kind === "income")) return false;

  const explicitPersonalSale = /\b(personal|used|secondhand|my old|my personal)\b/i.test(message);
  const hasProfitOrCost = marginLanguage.test(message);
  if (explicitPersonalSale && !hasProfitOrCost) return false;

  // A business profit/cost statement needs both sale proceeds and an expense draft.
  // Otherwise the assistant must ask instead of silently recording revenue as profit.
  const hasExpenseDraft = transactions.some((transaction) => transaction.kind === "expense");
  return !hasProfitOrCost || !hasExpenseDraft;
}
