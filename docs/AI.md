# AI integration

## Configuration

Set `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY`, and (optionally) `ANTHROPIC_MODEL` in the private server environment. The default model is `claude-haiku-4-5-20251001`. The provider adapter is server-only and uses Anthropic structured JSON output. The key must never use a `NEXT_PUBLIC_` prefix. Users can still record transactions manually if no key is configured or the provider is unavailable.

The current provider has not been called from this workspace because no API key was provided. Adding a working key may consume account credit when a user sends an assistant message.

## Provider boundary

`src/server/ai/service.ts` defines provider-independent extraction, question-answering, and recap operations. `provider-registry.ts` reads `AI_PROVIDER`. Provider-specific HTTP request and error mapping live in `providers/anthropic.ts`. Conversation records use normalized roles and remain in the database independently of provider selection. Add a future provider by implementing the same `AIProvider.completeJson` interface and registering its adapter; transaction and calculation code should not call vendor APIs directly.

## Safety and cost controls

- Input is capped at 2,000 characters and the assistant receives at most eight recent messages, each bounded to 2,000 characters.
- AI requests are rate-limited atomically per user to 10 per rolling hour, 40 per rolling day, and one every three seconds.
- Structured responses are validated by Zod; amounts, dates, categories, and transaction types are validated again before they become drafts.
- The assistant saves no extracted transaction until the user confirms. Transfers route to manual entry, where both accounts are selected.
- Questions that can be answered from verified records use deterministic database totals. Other narrative replies receive an exact period summary and are not allowed to introduce numerical figures.
- Recap generation may use the same boundary for observations only; all report figures remain calculated outside the model.
- Provider errors are normalized and do not expose credentials, request bodies, or vendor error text.
