import "server-only";
import { AnthropicProvider } from "@/server/ai/providers/anthropic";
import type { AIErrorCode, AIProvider, AIResult } from "@/server/ai/types";

export function getAIProvider(): AIResult<AIProvider> {
  const selected = (process.env.AI_PROVIDER || "anthropic").trim().toLowerCase();
  if (selected === "anthropic") return { ok: true, value: new AnthropicProvider() };
  return { ok: false, error: "unsupported_provider" satisfies AIErrorCode };
}
