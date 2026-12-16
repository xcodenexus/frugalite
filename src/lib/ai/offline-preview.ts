export const offlineAssistantGreeting =
  "Hi, I'm Frugalite. I can guide you around the app while the live assistant is being set up.";

export function getOfflineAssistantReply(message: string): string {
  const normalized = message.trim().toLowerCase();

  if (/\b(record|log|spent|paid|bought|received|transaction|income)\b/.test(normalized)) {
    return "The live assistant can turn a note into a transaction draft for you to review. In this preview, no transaction is created and your message is not saved.";
  }

  if (/\b(how much|spend|spending|balance|expense|money)\b/.test(normalized)) {
    return "The live assistant can answer from your verified Frugalite records. This preview does not read your financial data; use the dashboard totals above for your saved figures.";
  }

  if (/\b(help|how|what|where|when|why|can you)\b/.test(normalized)) {
    return "You can use the dashboard to review cash flow and activity, Transactions to record entries, and Budgets to set limits. This preview is local only and does not change your account.";
  }

  if (/\b(budget|expense|income|balance|money)\b/.test(normalized)) {
    return "The live assistant can answer from your verified Frugalite records. This preview does not read your financial data; use the dashboard totals above for your saved figures.";
  }

  return "Thanks for trying the chat. This local preview checks the interface only; it does not send your message to Claude, save it, or change your financial records.";
}
