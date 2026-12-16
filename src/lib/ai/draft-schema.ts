import { z } from "zod";

export type AssistantCategory = { id: string; name: string; kind: "income" | "expense" | "both" };

export const transactionDraftSchema = z.object({
  draft_id: z.string().uuid(),
  idempotency_key: z.string().uuid(),
  description: z.string().trim().min(1).max(160),
  amount: z.string().regex(/^\d{1,16}\.\d{2}$/),
  transaction_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kind: z.enum(["income", "expense", "refund", "savings_contribution"]),
  scope: z.enum(["personal", "business"]),
  category_id: z.string().uuid().nullable(),
  category_name: z.string().trim().min(1).max(60),
  merchant_or_recipient: z.string().max(120).nullable(),
  income_source: z.string().max(120).nullable(),
  item_name: z.string().max(120).nullable(),
});

export const draftMetadataSchema = z.object({
  type: z.literal("transaction_drafts"),
  status: z.enum(["pending", "saved"]),
  drafts: z.array(transactionDraftSchema).min(1).max(5),
}).strict();

export type TransactionDraft = z.infer<typeof transactionDraftSchema>;
export type DraftMetadata = z.infer<typeof draftMetadataSchema>;
