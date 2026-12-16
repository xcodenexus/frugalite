"use client";

import { FormEvent, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUp, Bot, ChevronDown, LoaderCircle, Sparkles, X } from "lucide-react";
import { sendAssistantMessage } from "@/app/(app)/assistant/actions";
import { draftMetadataSchema } from "@/lib/ai/draft-schema";
import { getOfflineAssistantReply, offlineAssistantGreeting } from "@/lib/ai/offline-preview";
import { BrandMark } from "@/components/brand-mark";

type WidgetMessage = { id: string; role: "user" | "assistant"; content: string; metadata?: unknown };

const suggestions = ["How do I add a transaction?", "Can you check my spending?"];

export function DashboardAssistantWidget({
  aiConfigured,
  conversationId,
  initialMessages,
}: {
  aiConfigured: boolean;
  conversationId: string;
  initialMessages: WidgetMessage[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<WidgetMessage[]>(() =>
    initialMessages.length ? initialMessages : aiConfigured ? [] : [{ id: "preview-greeting", role: "assistant", content: offlineAssistantGreeting }],
  );
  const [notice, setNotice] = useState("");
  const [isPending, startTransition] = useTransition();
  const endOfMessages = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) endOfMessages.current?.scrollIntoView({ block: "end" });
  }, [messages, open, isPending]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = message.trim();
    if (!content || isPending) return;

    if (!aiConfigured) {
      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), role: "user", content },
        { id: crypto.randomUUID(), role: "assistant", content: getOfflineAssistantReply(content) },
      ]);
      setMessage("");
      return;
    }

    const formData = new FormData();
    formData.set("content", content);
    formData.set("conversation_id", conversationId);
    const temporaryMessageId = crypto.randomUUID();
    setMessages((current) => [...current, { id: temporaryMessageId, role: "user", content }]);
    setNotice("");
    startTransition(async () => {
      const result = await sendAssistantMessage(formData);
      setNotice(result.message);
      if (result.ok) {
        setMessage("");
        router.refresh();
      } else {
        setMessages((current) => current.filter((item) => item.id !== temporaryMessageId));
      }
    });
  }

  return (
    <aside className="dashboard-assistant" aria-label="Frugalite assistant">
      {open && (
        <section id="dashboard-chat-panel" className="dashboard-chat-panel" aria-label="Ask Frugalite" aria-describedby="dashboard-chat-note">
          <header className="dashboard-chat-header">
            <span className="dashboard-chat-mark"><BrandMark size={34} /></span>
            <span className="dashboard-chat-heading"><strong>Ask Frugalite</strong><small><i aria-hidden="true" /> {aiConfigured ? "Ready to help" : "Local preview"}</small></span>
            <button type="button" className="dashboard-chat-close" onClick={() => setOpen(false)} aria-label="Minimize chat"><ChevronDown size={18} /></button>
          </header>

          <div className="dashboard-chat-log" role="log" aria-live="polite" aria-relevant="additions text">
            {!messages.length && (
              <div className="dashboard-chat-welcome">
                <span className="dashboard-chat-welcome-icon"><Bot size={20} /></span>
                <strong>What can I help with?</strong>
                <span>{aiConfigured ? "Ask about your records or start a transaction draft." : "Try a question. This preview won’t send or save it."}</span>
                <div className="dashboard-chat-suggestions">
                  {suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => setMessage(suggestion)}>{suggestion}</button>)}
                </div>
              </div>
            )}
            {messages.map((item) => {
              const hasDraft = item.role === "assistant" && draftMetadataSchema.safeParse(item.metadata).success;
              return (
                <article key={item.id} className={`dashboard-chat-message ${item.role === "user" ? "dashboard-chat-user" : "dashboard-chat-agent"}`}>
                  {item.role === "assistant" && <span className="dashboard-chat-avatar"><Sparkles size={13} /></span>}
                  <div className="dashboard-chat-bubble">
                    <p>{item.content}</p>
                    {hasDraft && <Link className="dashboard-chat-draft-link" href="/assistant">Review transaction draft</Link>}
                  </div>
                </article>
              );
            })}
            {isPending && <p className="dashboard-chat-pending"><LoaderCircle size={14} className="spin-icon" /> Checking your message…</p>}
            <div ref={endOfMessages} />
          </div>

          {notice && <p className="dashboard-chat-notice" role="status">{notice}</p>}
          <form className="dashboard-chat-composer" onSubmit={submit}>
            <label htmlFor="dashboard-chat-message" className="sr-only">Message Frugalite</label>
            <textarea
              id="dashboard-chat-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }}
              placeholder={aiConfigured ? "Ask a question…" : "Try the local preview…"}
              rows={1}
              maxLength={2000}
              disabled={isPending}
            />
            <button className="dashboard-chat-send" type="submit" disabled={isPending || !message.trim()} aria-label="Send message"><ArrowUp size={17} /></button>
          </form>
          <p className="dashboard-chat-note" id="dashboard-chat-note">
            {aiConfigured ? "Check transaction details before confirming." : "Preview only. Messages stay on this page and are not saved."}
          </p>
        </section>
      )}
      <button
        type="button"
        className={`dashboard-chat-launcher ${open ? "dashboard-chat-launcher-open" : ""}`}
        aria-expanded={open}
        aria-controls="dashboard-chat-panel"
        onClick={() => setOpen((current) => !current)}
      >
        {open ? <X size={19} /> : <span className="dashboard-launcher-mark"><BrandMark size={34} variant="inverse" /></span>}
        <span>{open ? "Close chat" : "Ask Frugalite"}</span>
        {!aiConfigured && !open && <span className="dashboard-preview-dot" aria-label="Preview mode" />}
      </button>
      <span className="sr-only">{!aiConfigured ? "AI preview. Claude API key is not configured." : "AI assistant is ready."}</span>
    </aside>
  );
}
