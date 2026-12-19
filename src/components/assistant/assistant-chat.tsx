"use client";

import { FormEvent, useEffect, useRef, useState, useTransition } from "react";
import { ArrowUp, Check, LoaderCircle, MessageSquare, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { confirmAssistantDrafts, sendAssistantMessage, AssistantActionResult } from "@/app/(app)/assistant/actions";
import { draftMetadataSchema, type DraftMetadata } from "@/lib/ai/draft-schema";
import { getOfflineAssistantReply, offlineAssistantGreeting } from "@/lib/ai/offline-preview";
import { formatCurrency } from "@/lib/finance/money";

type ChatMessage = { id: string; role: "user" | "assistant"; content: string; metadata: unknown };

const promptSuggestions = [
  { label: "Log expense", example: "I spent ₦3,500 on food today" },
  { label: "Record income", example: "I received ₦85,000 from a client" },
  { label: "Check spending", example: "How much did I spend this month?" },
  { label: "Top categories", example: "What's my biggest expense category?" },
];

export function AssistantChat({ conversationId, messages, aiConfigured }: { conversationId: string; messages: ChatMessage[]; aiConfigured: boolean }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<AssistantActionResult | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [localMessages, setLocalMessages] = useState<ChatMessage[]>(() => messages.length ? messages : aiConfigured ? [] : [{ id: "preview-greeting", role: "assistant", content: offlineAssistantGreeting, metadata: { type: "text" } }]);
  const visibleMessages = aiConfigured ? messages : localMessages;
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [visibleMessages, isPending]);

  function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!aiConfigured) {
      const content = message.trim();
      if (!content) return;
      setLocalMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), role: "user", content, metadata: { type: "text" } },
        { id: crypto.randomUUID(), role: "assistant", content: getOfflineAssistantReply(content), metadata: { type: "text" } },
      ]);
      setMessage("");
      setResult(null);
      return;
    }
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      try {
        const response = await sendAssistantMessage(formData);
        setResult(response);
        if (response.ok) {
          setMessage("");
          router.refresh();
        }
      } catch (_e) {
        setResult({ ok: false, message: "Something went wrong. Please try again." });
      }
    });
  }

  function handleConfirm(id: string) {
    setConfirmingId(id);
    startTransition(async () => {
      try {
        const response = await confirmAssistantDrafts(id);
        setResult(response);
        if (response.ok) router.refresh();
      } catch (_e) {
        setResult({ ok: false, message: "Could not save. Please try again." });
      } finally {
        setConfirmingId(null);
      }
    });
  }

  function useSuggestion(text: string) { setMessage(text); }

  return <div className="page-stack assistant-page">
    <div className="page-heading"><div><p className="eyebrow">FRUGALITE</p><h1>AI Assistant</h1><p className="muted">Log an activity or ask a question about verified records.</p></div><span className="private-chip"><Sparkles size={13} /> {aiConfigured ? "Private chat" : "Local preview"}</span></div>
    <section className="panel chat-panel" aria-label="Frugalite assistant conversation">
      <div className="chat-history" aria-live="polite">
        {visibleMessages.length === 0 && <div className="chat-welcome">
          <span className="empty-icon"><MessageSquare size={19} /></span>
          <strong>What would you like to keep track of?</strong>
          <span>Log transactions by describing them naturally, or ask about your spending.</span>
          <div className="prompt-suggestions-grid">{promptSuggestions.map((s) => <button key={s.label} type="button" className="prompt-suggestion" onClick={() => useSuggestion(s.example)}><span className="prompt-suggestion-label">{s.label}</span><span className="prompt-suggestion-text">{s.example}</span></button>)}</div>
        </div>}
        {visibleMessages.map((item) => {
          const metadata = draftMetadataSchema.safeParse(item.metadata);
          return <article key={item.id} className={`chat-message ${item.role === "user" ? "chat-user" : "chat-assistant"}`}>
            {item.role === "assistant" && <span className="assistant-message-icon"><Sparkles size={13} /></span>}
            <div className="message-body"><p>{item.content}</p>
              {metadata.success && <DraftPreview metadata={metadata.data} messageId={item.id} confirming={confirmingId === item.id} disabled={isPending} onConfirm={handleConfirm} />}
            </div>
          </article>;
        })}
        {isPending && <div className="thinking-state"><LoaderCircle size={15} className="spin-icon" /> Checking your message…</div>}
        <div ref={endRef} />
      </div>
      {result && <p className={`form-message chat-result ${result.ok ? "form-success" : "form-error"}`} role="status">{result.message}</p>}
      <form className="chat-composer" onSubmit={handleSend}>
        <input type="hidden" name="conversation_id" value={conversationId} />
        <label htmlFor="assistant-message" className="sr-only">Message Frugalite</label>
        <textarea id="assistant-message" name="content" required maxLength={2000} rows={2} value={message} onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder="Message Frugalite…" />
        <button className="send-button" type="submit" disabled={isPending || !message.trim()} aria-label="Send message"><ArrowUp size={18} /></button>
      </form>
      <p className="chat-footnote">{aiConfigured ? "Check transaction details before confirming. AI responses can make mistakes." : "Preview only. Messages stay on this page and are not saved."}</p>
    </section>
  </div>;
}

function DraftPreview({ metadata, messageId, confirming, disabled, onConfirm }: {
  metadata: DraftMetadata; messageId: string; confirming: boolean; disabled: boolean; onConfirm: (id: string) => void;
}) {
  return <div className="draft-preview">
    {metadata.drafts.map((draft) => <div className="draft-row" key={draft.draft_id}><span className="draft-mark"><Check size={13} /></span><div><strong>{draft.description}</strong><span>{draft.category_name} · {draft.transaction_date} · {draft.scope}</span></div><b>{formatCurrency(draft.amount)}</b></div>)}
    {metadata.status === "pending" ? <button type="button" className="button button-primary draft-confirm" onClick={() => onConfirm(messageId)} disabled={confirming || disabled}>{confirming ? "Saving…" : <><Check size={14} /> Confirm and save {metadata.drafts.length > 1 ? "transactions" : "transaction"}</>}</button> : <p className="draft-saved"><Check size={14} /> Confirmed and saved</p>}
  </div>;
}
