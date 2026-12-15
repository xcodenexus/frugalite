# Security baseline and review checklist

Frugalite handles financial information. Security is a design constraint for every stage, not a final cosmetic pass.

## Required controls

- Supabase Auth for identity; verify authenticated user identity on every server operation.
- PostgreSQL RLS on every user-owned table, with policies using the authenticated user ID for reads and writes. Test cross-user access boundaries before release.
- Keep Supabase service-role and AI provider keys in server-only environment variables. `.env*` files (except `.env.example`) are ignored by Git.
- Validate all API input and provider output on the server; constrain amounts, lengths, dates, IDs, and allowed transaction types.
- Use server-side authorization in addition to RLS; never trust a client-supplied user ID.
- Parameterize queries, use safe output rendering, and return generic errors without secrets or database internals.
- Limit AI request frequency and input size; use idempotency/duplicate detection for transaction writes.
- Require explicit confirmation for destructive actions; do not write model-proposed transactions until validated and confirmed as needed.
- Minimize financial data in prompts and logs; bound conversation history and support deletion policies.
- Keep manual entry and verified calculations independent of AI availability.

## Release review

- Inspect staged files and Git history for credentials, tokens, personal data, or generated build artifacts.
- Review every database migration, constraint, index, and RLS policy, including update/delete policies.
- Check protected routes for missing authentication, ownership checks, CSRF/session concerns, and rate limits.
- Inspect dependencies and framework configuration for current advisories at implementation time.
- Review error handling, logs, caching, exports, and PWA caching so private financial data is not exposed across sessions.
- Treat a clean review as evidence of risk reduction, not proof that no vulnerabilities exist.
