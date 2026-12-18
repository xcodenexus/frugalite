export type FinanceScope = "personal" | "business";

const businessClues = /\b(business|work|office|shop|store|company|client|customer|supplier|stock|inventory|staff|project|naira sales|for my trade|for the shop|for shop|for the business|for work|business expense|business use)\b/i;
const personalClues = /\b(personal|myself|for me|for my family|my family|my home|at home|for house|my own|my personal|personal use|family use)\b/i;
const transactionClues = /\b(spend|spent|buy|bought|purchase|paid|pay|received|earned|sold|sale|income|expense|save|saved|contribute|contribution|purchase|debit|credit|naira|k|thousand|million)\b/i;

export function inferFinanceScope(message: string): FinanceScope | null {
  const business = businessClues.test(message);
  const personal = personalClues.test(message);
  if (business === personal) return null;
  return business ? "business" : "personal";
}

export function getScopeClarification(message: string, recentUserMessages: string[] = []): string | null {
  const explicitScope = inferFinanceScope(message);
  if (explicitScope) return null;

  const answer = message.trim().toLocaleLowerCase().replace(/[.!?]+$/u, "");
  const shortAnswer: FinanceScope | null = /^(business|for business|business one|na business|na for business)$/.test(answer)
    ? "business"
    : /^(personal|for personal|personal one|na personal|na for house)$/.test(answer)
      ? "personal"
      : null;
  if (shortAnswer && recentUserMessages.some((item) => transactionClues.test(item))) return null;

  if (!transactionClues.test(message)) return null;
  return "Was this personal, or for a business?";
}

export function resolveFinanceScope(message: string, recentUserMessages: string[], fallback: FinanceScope): FinanceScope {
  const direct = inferFinanceScope(message);
  if (direct) return direct;
  const answer = message.trim().toLocaleLowerCase().replace(/[.!?]+$/u, "");
  if (/^(business|for business|business one|na business|na for business)$/.test(answer)
    && recentUserMessages.some((item) => transactionClues.test(item))) return "business";
  if (/^(personal|for personal|personal one|na personal|na for house)$/.test(answer)
    && recentUserMessages.some((item) => transactionClues.test(item))) return "personal";
  return fallback;
}
