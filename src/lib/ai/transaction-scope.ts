export type FinanceScope = "personal" | "business";

const businessClues = /\b(business|work|office|shop|store|company|client|customer|supplier|stock|inventory|staff|project|naira sales|for my trade|for the shop|for shop|for the business|for work|business expense|business use|domain)\b/i;
const personalClues = /\b(personal|myself|for me|for my family|my family|my home|at home|for house|my own|my personal|personal use|family use)\b/i;
const everydayPersonal = /\b(food|eat|ate|lunch|dinner|breakfast|supper|snack|groceries|grocery|market|cook|cooking|rice|bread|beans|garri|yam|tomato|pepper|meat|fish|chicken|egg|fruit|drink|water|juice|soft drink|beer|wine|fuel|petrol|diesel|gas|transport|bus|taxi|uber|bolt|keke|okada|danfo|fare|airtime|data|recharge|top.?up|rent|electricity|light bill|nepa|phcn|dstv|gotv|netflix|subscription|school fees|tuition|book|uniform|medicine|hospital|clinic|doctor|pharmacy|drug|clothes|clothing|shoes|salon|haircut|barber|laundry|church|tithe|offering|gift|birthday|wedding|party|baby|child|children|kid|diaper|milk|cream|soap|toothpaste|detergent|cleaning|repair|plumber|mechanic|tailor)\b/i;
const transactionClues = /\b(spend|spent|buy|bought|purchase|paid|pay|received|earned|sold|sale|income|expense|save|saved|contribute|contribution|purchase|debit|credit|naira|k|thousand|million)\b/i;

function hasMixedScopeSignals(message: string): boolean {
  const hasBusiness = businessClues.test(message);
  const hasEveryday = everydayPersonal.test(message);
  const hasPersonal = personalClues.test(message);
  return hasBusiness && (hasEveryday || hasPersonal);
}

export function inferFinanceScope(message: string): FinanceScope | null {
  if (hasMixedScopeSignals(message)) return null;
  const business = businessClues.test(message);
  const personal = personalClues.test(message);
  if (business && !personal) return "business";
  if (personal && !business) return "personal";
  if (business && personal) return null;
  if (everydayPersonal.test(message)) return "personal";
  return null;
}

export function getScopeClarification(message: string, recentUserMessages: string[] = []): string | null {
  if (hasMixedScopeSignals(message)) return null;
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
  if (hasMixedScopeSignals(message)) return fallback;
  const direct = inferFinanceScope(message);
  if (direct) return direct;
  const answer = message.trim().toLocaleLowerCase().replace(/[.!?]+$/u, "");
  if (/^(business|for business|business one|na business|na for business)$/.test(answer)
    && recentUserMessages.some((item) => transactionClues.test(item))) return "business";
  if (/^(personal|for personal|personal one|na personal|na for house)$/.test(answer)
    && recentUserMessages.some((item) => transactionClues.test(item))) return "personal";
  return fallback;
}
