export type AIErrorCode = "not_configured" | "unsupported_provider" | "rate_limited" | "unavailable" | "invalid_response";
export type AIResult<T> = { ok: true; value: T } | { ok: false; error: AIErrorCode };
export type AIConversationMessage = { role: "user" | "assistant"; content: string };

export type StructuredRequest = {
  system: string;
  messages: AIConversationMessage[];
  schemaName: string;
  schema: Record<string, unknown>;
  maxTokens: number;
};

export interface AIProvider {
  completeJson<T>(request: StructuredRequest): Promise<AIResult<T>>;
}

export type ExtractedTransaction = {
  description: string;
  amount: string | null;
  transaction_date: string | null;
  kind: "income" | "expense" | "transfer" | "refund" | "savings_contribution";
  scope: "personal" | "business";
  category: string | null;
  merchant_or_recipient: string | null;
  income_source: string | null;
  item_name: string | null;
};

export type TransactionExtraction = {
  reply: string;
  clarification_required: boolean;
  transactions: ExtractedTransaction[];
};
