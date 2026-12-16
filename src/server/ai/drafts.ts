import { randomUUID } from "node:crypto";
import type { TransactionExtraction } from "@/server/ai/types";
import { formatCurrency, normalizeAmount } from "@/lib/finance/money";
import { resolveTransactionDate } from "@/lib/finance/date-period";
import { needsSaleClarification } from "@/lib/ai/sale-clarification";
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
): { clarification: string | null; metadata: DraftMetadata | null } {
  if (!extraction.transactions.length) return { clarification: null, metadata: null };
  if (extraction.clarification_required) return { clarification: extraction.reply, metadata: null };
  if (needsSaleClarification(sourceMessage, extraction.transactions)) {
    const sale = extraction.transactions.find((transaction) => transaction.kind === "income");
    const amount = sale?.amount ? normalizeAmount(sale.amount) : null;
    const proceeds = amount ? `I have ${formatCurrency(amount)} as the sale amount. ` : "";
    return {
      clarification: `${proceeds}Was this a personal sale or a business sale? For a business sale, what profit did you make, or what did the item cost you? I won’t prepare a draft until that’s clear.`,
      metadata: null,
    };
  }
  if (extraction.transactions.some((transaction) => transaction.kind === "transfer")) {
    return { clarification: "Transfers need two account choices. Add this one from Transactions so both accounts are recorded.", metadata: null };
  }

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
      scope: transaction.scope,
      category_id: categoryRequired ? category!.id : null,
      category_name: categoryRequired ? category!.name : "Savings contribution",
      merchant_or_recipient: transaction.merchant_or_recipient,
      income_source: transaction.income_source,
      item_name: transaction.item_name,
    });
  }
  return { clarification: null, metadata: { type: "transaction_drafts", status: "pending", drafts } };
}
