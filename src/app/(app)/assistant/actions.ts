"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getLagosToday, resolveReportingPeriod } from "@/lib/finance/date-period";
import { formatCurrency } from "@/lib/finance/money";
import { answerFromVerifiedFacts, type VerifiedPeriodSummary } from "@/server/ai/answers";
import { extractTransactions, answerFinancialQuestion } from "@/server/ai/service";
import { prepareTransactionDrafts } from "@/server/ai/drafts";
import { draftMetadataSchema } from "@/lib/ai/draft-schema";

export type AssistantActionResult = { ok: true; message: string } | { ok: false; message: string };

function reply(message: string, ok = true): AssistantActionResult { return { ok, message }; }

const summarySchema = z.object({
  transaction_count: z.number().int().nonnegative(),
  income: z.string(), expenses: z.string(), refunds: z.string(), savings_contributions: z.string(), transfers: z.string(),
  net_cash_flow: z.string(), savings_rate_percent: z.string(),
  expenses_by_category: z.array(z.object({ category_id: z.string().nullable(), category_name: z.string(), amount: z.string() })),
  income_by_source: z.array(z.object({ source: z.string(), amount: z.string() })),
  highest_expense: z.object({ id: z.string(), description: z.string(), amount: z.string(), transaction_date: z.string() }).nullable(),
  most_frequent_items: z.array(z.object({ item: z.string(), count: z.number().int().nonnegative() })),
  business_revenue: z.string(), business_expenses: z.string(), business_gross_profit: z.string(),
}).strict();

function mapProviderError(error: string) {
  if (error === "not_configured") return "AI is not configured yet. You can still record transactions manually.";
  if (error === "rate_limited") return "The AI provider is busy. Wait a moment and try again.";
  if (error === "unsupported_provider") return "The selected AI provider is not available yet. Manual transactions still work.";
  return "The AI assistant is temporarily unavailable. Your message was not used to create a transaction.";
}

function isQuestion(text: string) {
  return text.includes("?") || /^(how|what|which|where|when|why|tell me|show me|do i|did i|am i|compare)\b|\b(how much|what category|which category|where did i spend|how many|my spending|compare with)\b/i.test(text.trim());
}

async function storeAssistantMessage(supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>, userId: string, conversationId: string, content: string, metadata: unknown) {
  const { error } = await supabase.from("chat_messages").insert({ conversation_id: conversationId, user_id: userId, role: "assistant", content, metadata });
  await supabase.from("chat_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId).eq("user_id", userId);
  if (!error) revalidatePath("/assistant");
  return !error;
}

export async function sendAssistantMessage(formData: FormData): Promise<AssistantActionResult> {
  const content = typeof formData.get("content") === "string" ? String(formData.get("content")).trim() : "";
  const conversationId = typeof formData.get("conversation_id") === "string" ? String(formData.get("conversation_id")) : "";
  const parsed = z.string().min(1).max(2000).safeParse(content);
  if (!parsed.success) return reply("Write a message of up to 2,000 characters.", false);
  if (conversationId && !z.string().uuid().safeParse(conversationId).success) return reply("Refresh the page and try again.", false);

  const supabase = await createSupabaseServerClient();
  if (!supabase) return reply("Connect Supabase to use the assistant.", false);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return reply("Your session ended. Sign in again.", false);

  const { data: allowed, error: limitError } = await supabase.rpc("consume_ai_request");
  if (limitError) return reply("AI is not ready yet. Apply the AI migration and try again.", false);
  if (!allowed) return reply("You’ve reached the AI request limit. Try again later.", false);

  let activeConversationId = conversationId;
  if (activeConversationId) {
    const { data: conversation } = await supabase.from("chat_conversations").select("id").eq("id", activeConversationId).eq("user_id", user.id).maybeSingle();
    if (!conversation) return reply("That conversation is unavailable. Start a new message.", false);
  } else {
    const title = parsed.data.slice(0, 80) || "Money chat";
    const { data: conversation, error } = await supabase.from("chat_conversations").insert({ user_id: user.id, title }).select("id").single();
    if (error || !conversation) return reply("We couldn’t start a conversation. Try again.", false);
    activeConversationId = conversation.id;
  }

  const { error: userMessageError } = await supabase.from("chat_messages").insert({ conversation_id: activeConversationId, user_id: user.id, role: "user", content: parsed.data });
  if (userMessageError) return reply("We couldn’t save your message. Try again.", false);
  const { data: historyRows } = await supabase.from("chat_messages").select("role, content").eq("conversation_id", activeConversationId).eq("user_id", user.id).order("created_at", { ascending: false }).limit(8);
  const messages = (historyRows ?? []).reverse().map((item) => ({ role: item.role as "user" | "assistant", content: item.content.slice(0, 2000) }));
  const today = getLagosToday();
  const { data: categoryRows } = await supabase.from("categories").select("id,name,kind").order("name").limit(100);
  const categories = (categoryRows ?? []).map((item) => ({ id: item.id, name: item.name, kind: item.kind as "income" | "expense" | "both" }));

  let responseText: string;
  let metadata: unknown = { type: "text" };
  if (isQuestion(parsed.data)) {
    const period = resolveReportingPeriod(parsed.data, today);
    const { data: summaryData, error } = await supabase.rpc("get_financial_period_summary", { p_start: period.start, p_end: period.end });
    const facts = summarySchema.safeParse(summaryData);
    if (error || !facts.success) {
      responseText = "I couldn’t retrieve verified figures for that period. Check your saved transactions and try again.";
    } else {
      const knownAnswer = answerFromVerifiedFacts(parsed.data, period, facts.data as VerifiedPeriodSummary);
      if (knownAnswer) {
        responseText = knownAnswer;
      } else {
        const ai = await answerFinancialQuestion({ messages, verifiedFacts: { period, summary: facts.data } });
        if (!ai.ok) responseText = mapProviderError(ai.error);
        else if (/[₦]|\bNGN\b|\b\d/.test(ai.value.reply)) responseText = `For ${period.label}, your verified income was ${formatCurrency(facts.data.income)} and spending after refunds was ${formatCurrency(facts.data.expenses)}. Ask about a category, savings, business results, or largest expense for a precise figure.`;
        else responseText = ai.value.reply;
      }
    }
  } else {
    const ai = await extractTransactions({ messages, categories: categories.map((item) => item.name), today });
    if (!ai.ok) {
      responseText = mapProviderError(ai.error);
    } else {
      const prepared = prepareTransactionDrafts(ai.value, categories, today, parsed.data);
      if (prepared.clarification) {
        responseText = prepared.clarification;
      } else if (prepared.metadata) {
        responseText = "Review the transaction details below. They will be saved only after you confirm.";
        metadata = prepared.metadata;
      } else {
        responseText = /\b(saved|recorded|added)\b/i.test(ai.value.reply) ? "I haven’t saved anything. Tell me what you’d like to record, or add it manually." : ai.value.reply;
      }
    }
  }

  const saved = await storeAssistantMessage(supabase, user.id, activeConversationId, responseText, metadata);
  return saved ? reply("Reply ready.") : reply("I prepared a response, but couldn’t save it. Refresh the page to continue.", false);
}

export async function confirmAssistantDrafts(messageId: string): Promise<AssistantActionResult> {
  if (!z.string().uuid().safeParse(messageId).success) return reply("Invalid transaction draft.", false);
  const supabase = await createSupabaseServerClient();
  if (!supabase) return reply("Connect Supabase to save transactions.", false);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return reply("Your session ended. Sign in again.", false);
  const { data: message, error } = await supabase.from("chat_messages").select("id,conversation_id,metadata").eq("id", messageId).eq("user_id", user.id).eq("role", "assistant").maybeSingle();
  if (error || !message) return reply("That draft is unavailable.", false);
  const parsed = draftMetadataSchema.safeParse(message.metadata);
  if (!parsed.success) return reply("That draft is no longer valid. Record it manually instead.", false);
  if (parsed.data.status === "saved") return reply("These transactions have already been saved.");

  for (const draft of parsed.data.drafts) {
    const { data: category, error: categoryError } = await supabase.from("categories").select("id,kind").eq("id", draft.category_id).maybeSingle();
    const categoryMatches = category && (category.kind === "both" || (draft.kind === "income" && category.kind === "income") || (draft.kind !== "income" && category.kind === "expense"));
    if (categoryError || !categoryMatches) return reply("A suggested category is no longer available. Record the transactions manually.", false);
    const { error: insertError } = await supabase.from("transactions").insert({
      user_id: user.id,
      kind: draft.kind,
      scope: draft.scope,
      amount: draft.amount,
      currency_code: "NGN",
      description: draft.description,
      transaction_date: draft.transaction_date,
      category_id: draft.category_id,
      merchant_or_recipient: draft.merchant_or_recipient,
      income_source: draft.income_source,
      item_name: draft.item_name,
      idempotency_key: draft.idempotency_key,
    });
    if (insertError?.code === "23505") {
      const { data: existing } = await supabase.from("transactions").select("id").eq("user_id", user.id).eq("idempotency_key", draft.idempotency_key).maybeSingle();
      if (existing) continue;
    }
    if (insertError) return reply("A transaction could not be saved. Retry the confirmation to finish any remaining entries.", false);
  }

  const updatedMetadata = { ...parsed.data, status: "saved" as const };
  const { error: updateError } = await supabase.from("chat_messages").update({ metadata: updatedMetadata, content: "Transactions saved." }).eq("id", message.id).eq("user_id", user.id);
  if (updateError) return reply("The transactions were saved, but the conversation could not be updated. Refresh to check the ledger.", false);
  revalidatePath("/", "layout");
  revalidatePath("/assistant");
  return reply(`${parsed.data.drafts.length} transaction${parsed.data.drafts.length === 1 ? "" : "s"} saved.`);
}
