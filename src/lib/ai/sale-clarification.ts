import { formatCurrency, normalizeAmount } from "../finance/money.ts";

type SaleCandidate = {
  kind: string;
  amount?: string | null;
};

const saleLanguage = /\b(sold|sell|sale|resold|resale)\b/i;
const marginLanguage = /\b(profit|margin|cost|bought|purchase|paid for)\b/i;

/** Keep a sale's proceeds from being treated as profit when its context is unclear. */
export function needsSaleClarification(message: string, transactions: SaleCandidate[]): boolean {
  const hasIncomeDraft = transactions.some((transaction) => transaction.kind === "income");
  const clearSaleStatement = /\b(?:i|we)\s+(?:just\s+)?(?:sold|resold)\b/i.test(message);
  if (!saleLanguage.test(message) || (!hasIncomeDraft && !clearSaleStatement)) return false;

  const explicitPersonalSale = /\b(personal|used|secondhand|my old|my personal)\b/i.test(message);
  const hasProfitOrCost = marginLanguage.test(message);
  if (explicitPersonalSale && !hasProfitOrCost) return false;

  // A business profit/cost statement needs both sale proceeds and an expense draft.
  // Otherwise the assistant must ask instead of silently recording revenue as profit.
  const hasExpenseDraft = transactions.some((transaction) => transaction.kind === "expense");
  return !hasProfitOrCost || !hasExpenseDraft;
}

export function getSaleClarification(message: string, transactions: SaleCandidate[]): string | null {
  if (!needsSaleClarification(message, transactions)) return null;
  const sale = transactions.find((transaction) => transaction.kind === "income");
  const amount = sale?.amount ? normalizeAmount(sale.amount) : null;
  const proceeds = amount ? `I have ${formatCurrency(amount)} as the sale amount. ` : "";
  return `${proceeds}Was this a personal sale or a business sale? For a business sale, what profit did you make, or what did the item cost you? I won’t prepare a draft until that’s clear.`;
}
