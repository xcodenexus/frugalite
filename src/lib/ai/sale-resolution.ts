import { fromMinorUnits, normalizeAmount, toMinorUnits } from "../finance/money.ts";

export type SaleTransaction = {
  description: string;
  amount: string | null;
  transaction_date: string | null;
  kind: "income" | "expense" | "refund" | "savings_contribution";
  scope: "personal" | "business";
  category: string | null;
  merchant_or_recipient: string | null;
  income_source: string | null;
  item_name: string | null;
};

type CategoryOption = { name: string; kind: string };

const AMOUNT = String.raw`(?:₦|ngn\s*|n(?=\d))?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|m|thousand|million)?\b`;
const MAX_CONTEXT_MESSAGES = 4;
const saleContext = /\b(sold|sell|selling|sale|resold|resale|got paid|was paid|paid me|received)\b/i;
const personalSale = /\b(personal sale|used|secondhand|second-hand|my old)\b/i;
const profitAfter = new RegExp(String.raw`\b(?:profit|gain|margin)\s*(?:is|was|of|na|=|:)?\s*${AMOUNT}`, "i");
const profitBefore = new RegExp(String.raw`${AMOUNT}(?:\s+[a-z']+){0,6}?\s+(?:profit|gain)\b`, "i");
const costPattern = new RegExp(
  String.raw`\b(?:cost(?:s)?(?:\s+me)?|cost\s+price(?:\s+(?:is|was))?|capital(?:\s+(?:is|was))?|bought(?:\s+it)?(?:\s+(?:for|at))?|got\s+it\s+for)\s*${AMOUNT}`,
  "i",
);
const salePrice = new RegExp(
  String.raw`\b(?:sold(?:\s+[a-z0-9'-]+){0,4}?\s+(?:for|at)|got\s+paid|was\s+paid|paid|received|sale\s+of|price(?:\s+(?:is|was))?)\s*${AMOUNT}`,
  "i",
);
const itemPattern = /\bsold\s+(?:an?\s+|my\s+|the\s+|some\s+)?([a-z0-9][a-z0-9 -]{1,30}?)(?=\s+(?:for|at|and|but|now|today|yesterday)\b|[.,;!?]|$)/i;
const COST_CATEGORY = /(cost of goods|cogs|inventory|stock|supplies|purchase|business)/i;
const REVENUE_CATEGORY = /(sale|business|revenue)/i;

function toAmount(value: string | undefined, suffix: string | undefined): bigint | null {
  if (!value) return null;
  const multiplier = { k: 1000, thousand: 1000, m: 1000000, million: 1000000 }[(suffix ?? "").toLowerCase()] ?? 1;
  const base = toMinorUnits(value.replace(/,/g, ""));
  return base === null ? null : base * BigInt(multiplier);
}

/** Newest message first, so a correction overrides what was said earlier. */
function latestAmount(pattern: RegExp, messages: string[]): bigint | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const match = pattern.exec(messages[index]);
    const found = match ? toAmount(match[1], match[2]) : null;
    if (found !== null && found > 0n) return found;
  }
  return null;
}

export type ResolvedSale = { gross: string; cost: string; item: string | null; date: string | null; incomeSource: string | null };

/**
 * Combines facts spread over several chat turns ("I sold X for 25k" ... "my profit is 10k")
 * into one gross figure and a derived cost. Returns null unless both can be verified from the
 * user's own words, so the assistant never invents a profit or cost.
 */
export function resolveSaleFromConversation(userMessages: string[], extracted: SaleTransaction[]): ResolvedSale | null {
  const recent = userMessages.slice(-MAX_CONTEXT_MESSAGES);
  const joined = recent.join(" ");
  if (!saleContext.test(joined) || personalSale.test(joined)) return null;

  const profit = latestAmount(profitAfter, recent) ?? latestAmount(profitBefore, recent);
  const statedCost = latestAmount(costPattern, recent);
  if (profit === null && statedCost === null) return null;

  const income = extracted.find((item) => item.kind === "income");
  const modelGross = income?.amount ? toMinorUnits(normalizeAmount(income.amount) ?? "") : null;
  const margin = profit ?? 0n;
  const candidates = [latestAmount(salePrice, recent), modelGross].filter((value): value is bigint => value !== null && value > margin);
  if (!candidates.length) return null;
  const gross = candidates.reduce((largest, value) => (value > largest ? value : largest));

  const cost = statedCost ?? (profit === null ? null : gross - profit);
  if (cost === null || cost <= 0n || cost >= gross) return null;

  const item = [...recent].reverse().map((message) => itemPattern.exec(message)?.[1]?.trim()).find(Boolean) ?? income?.item_name ?? null;
  return { gross: fromMinorUnits(gross), cost: fromMinorUnits(cost), item, date: income?.transaction_date ?? null, incomeSource: income?.income_source ?? null };
}

function pickCategory(categories: CategoryOption[], kinds: string[], preferred: string | null, pattern: RegExp): string | null {
  const eligible = categories.filter((item) => kinds.includes(item.kind));
  const named = eligible.find((item) => item.name.toLowerCase() === preferred?.toLowerCase());
  return (named ?? eligible.find((item) => pattern.test(item.name)) ?? eligible[0])?.name ?? null;
}

/** Revenue at the gross sale price plus a business cost-of-sale expense for the difference. */
export function buildSaleTransactions(sale: ResolvedSale, extracted: SaleTransaction[], categories: CategoryOption[]): SaleTransaction[] {
  const income = extracted.find((item) => item.kind === "income");
  const expense = extracted.find((item) => item.kind === "expense");
  const label = sale.item ?? "item";
  const base = { transaction_date: sale.date, scope: "business" as const, merchant_or_recipient: null, item_name: label };
  return [
    { ...base, description: income?.description || `Sold ${label}`, amount: sale.gross, kind: "income", income_source: sale.incomeSource, category: pickCategory(categories, ["income", "both"], income?.category ?? null, REVENUE_CATEGORY) },
    { ...base, description: `Cost of ${label}`, amount: sale.cost, kind: "expense", income_source: null, category: pickCategory(categories, ["expense", "both"], expense?.category ?? null, COST_CATEGORY) },
  ];
}
