import "server-only";
import type { AIProvider, AIResult, StructuredRequest } from "@/server/ai/types";

type AnthropicMessageResponse = {
  content?: Array<{ type?: string; text?: string }>;
};

function mapHttpError(status: number): AIResult<never> {
  if (status === 401 || status === 403) return { ok: false, error: "not_configured" };
  if (status === 429 || status === 529) return { ok: false, error: "rate_limited" };
  if (status >= 500) return { ok: false, error: "unavailable" };
  return { ok: false, error: "invalid_response" };
}

export class AnthropicProvider implements AIProvider {
  async completeJson<T>(request: StructuredRequest): Promise<AIResult<T>> {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return { ok: false, error: "not_configured" };
    const model = process.env.ANTHROPIC_MODEL || "claude-haiku-4-5-20251001";
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: Math.max(64, Math.min(request.maxTokens, 1200)),
          system: request.system,
          messages: request.messages,
          output_config: {
            format: { type: "json_schema", schema: request.schema },
          },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) return mapHttpError(response.status);
      const payload = await response.json() as AnthropicMessageResponse;
      const text = payload.content?.find((block) => block.type === "text")?.text;
      if (!text) return { ok: false, error: "invalid_response" };
      return { ok: true, value: JSON.parse(text) as T };
    } catch {
      return { ok: false, error: "unavailable" };
    }
  }
}
