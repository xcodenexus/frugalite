import { randomUUID } from "node:crypto";
import type { TransactionExtraction } from "@/server/ai/types";
import { normalizeAmount } from "@/lib/finance/money";
import { resolveTransactionDate } from "@/lib/finance/date-period";
import { getSaleClarification } from "@/lib/ai/sale-clarification";
import { getScopeClarification, resolveFinanceScope } from "@/lib/ai/transaction-scope";
import type { AssistantCategory, DraftMetadata, TransactionDraft } from "@/lib/ai/draft-schema";

function validDate(value: string): boolean {
  if (value.startsWith("0000")) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function prepareTransactionDrafts(
  extraction: TransactionExtraction,
  categories: AssistantCategory[],
  today: string,
  sourceMessage: string,
  recentUserMessages: string[] = [],
): { clarification: string | null; metadata: DraftMetadata | null } {
  const saleClarification = getSaleClarification(sourceMessage, extraction.transactions);
  if (saleClarification) return { clarification: saleClarification, metadata: null };
  const scopeClarification = getScopeClarification(sourceMessage, recentUserMessages);
  if (scopeClarification && extraction.transactions.length) return { clarification: scopeClarification, metadata: null };
  if (!extraction.transactions.length) return { clarification: null, metadata: null };
  if (extraction.clarification_required) return { clarification: extraction.reply, metadata: null };
  const drafts: TransactionDraft[] = [];
  for (const transaction of extraction.transactions) {
    const amount = transaction.amount ? normalizeAmount(transaction.amount) : null;
    const date = resolveTransactionDate(sourceMessage, transaction.transaction_date, today);
    const category = transaction.category
      ? categories.find((item) => item.name.toLocaleLowerCase() === transaction.category?.trim().toLocaleLowerCase())
      : undefined;
    const categoryMatchesType = category && (category.kind === "both" || (transaction.kind === "income" && category.kind === "income") || (transaction.kind !== "income" && category.kind === "expense"));
    const categoryRequired = transaction.kind !== "savings_contribution";
    if (!amount || !date || !validDate(date) || (categoryRequired && (!category || !categoryMatchesType))) {
      return { clarification: "I couldn’t verify every amount, date, and category. Please clarify the entry or add it manually in Transactions.", metadata: null };
    }
    drafts.push({
      draft_id: randomUUID(),
      idempotency_key: randomUUID(),
      description: transaction.description,
      amount,
      transaction_date: date,
      kind: transaction.kind as TransactionDraft["kind"],
      scope: resolveFinanceScope(sourceMessage, recentUserMessages, transaction.scope),
      category_id: categoryRequired ? category!.id : null,
      category_name: categoryRequired ? category!.name : "Savings contribution",
      merchant_or_recipient: transaction.merchant_or_recipient,
      income_source: transaction.income_source,
      item_name: transaction.item_name,
    });
  }
  return { clarification: null, metadata: { type: "transaction_drafts", status: "pending", drafts } };
}
