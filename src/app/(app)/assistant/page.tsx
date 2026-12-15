import type { Metadata } from "next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AssistantChat } from "@/components/assistant/assistant-chat";

export const metadata: Metadata = { title: "AI Assistant" };

export default async function AssistantPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <AssistantChat conversationId="" messages={[]} />;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <AssistantChat conversationId="" messages={[]} />;
  const { data: conversation } = await supabase.from("chat_conversations").select("id").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(1).maybeSingle();
  if (!conversation) return <AssistantChat conversationId="" messages={[]} />;
  const { data: rows } = await supabase.from("chat_messages").select("id,role,content,metadata,created_at").eq("user_id", user.id).eq("conversation_id", conversation.id).order("created_at", { ascending: false }).limit(40);
  const messages = (rows ?? []).reverse().map((row) => ({
    id: row.id,
    role: row.role as "user" | "assistant",
    content: row.content,
    metadata: row.metadata as unknown,
  }));
  return <AssistantChat conversationId={conversation.id} messages={messages} />;
}
