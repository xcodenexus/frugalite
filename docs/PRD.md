# Frugalite Product Requirements Document

**Status:** Baseline approved from the supplied development brief  
**Product:** Frugalite — AI-powered personal finance and budgeting  
**Initial locale:** Nigeria (NGN, Africa/Lagos)  
**Design source:** Supplied mobile and desktop screenshots retained locally and excluded from Git

## 1. Product summary

Frugalite helps people understand and manage personal and small-business finances. Users can record activity manually or describe it in natural language. The app stores financial records in Supabase, calculates every financial figure deterministically, and uses an AI assistant only to interpret language and explain verified figures.

## 2. Goals and non-goals

### Goals

- Record, search, correct, and review income, expenses, transfers, refunds, and savings contributions.
- Present accurate dashboard, analytics, budgets, goals, and period recaps backed by persisted records.
- Support personal and business activity without treating business revenue as personal profit.
- Offer a conversational assistant with an interchangeable provider layer, beginning with Anthropic.
- Deliver a responsive desktop and iPhone experience aligned with the supplied warm terracotta design.
- Protect private financial data with authenticated server-side access controls and database row-level security.

### Non-goals

- Full double-entry accounting, tax filing, banking integrations, investment advice, or autonomous money movement.
- AI as the source of truth for financial math or transaction persistence.
- Paid infrastructure without explicit product approval.

## 3. Users and key journeys

Primary user: an individual tracking personal finances and optionally a small business, in Nigeria, primarily through a phone.

1. Sign up or sign in, configure profile, currency, and locale.
2. Add a transaction manually or describe one or more transactions to the assistant.
3. Review extracted details and confirm ambiguous or destructive actions before writes.
4. See confirmed records reflected in dashboard, transaction list, budgets, analytics, and recaps.
5. Inspect the transactions behind any figure and correct records when needed.
6. Review weekly/monthly patterns, compare periods, and export a report where practical.

## 4. Product requirements

### 4.1 Experience and design

- Follow the supplied screenshots: warm off-white canvas, terracotta/coral accents, charcoal typography, neutral cards, fine borders, rounded corners, restrained shadows, ample whitespace.
- Desktop: persistent sidebar and clear page content. Mobile: compact bottom navigation, touch-sized controls, responsive layouts and iOS safe-area handling.
- Keep a consistent visual language across Dashboard, Transactions, AI Assistant, Analytics, Budgets, Recaps, and Settings.
- Provide useful loading, empty, success, and error states. No dead-end navigation or production demo data.

### 4.2 Authentication, profile, and settings

- Supabase Auth sign-up/sign-in/sign-out and secure server-managed sessions.
- Profile preferences include NGN default currency, Africa/Lagos timezone, regional/date formats, theme, and notification preferences.
- Provide account/security settings and password management through supported auth flows.

### 4.3 Transactions and accounts

- Persist description, exact amount, transaction type, category, date, account, merchant/recipient, notes, optional income source, optional business project/item, and personal/business classification.
- Support create, read, edit, delete, search, category/date/type filtering, and pagination as needed.
- Preserve correction history where practical; require confirmation before destructive changes.
- Distinguish income, expenses, transfers between owned accounts, refunds, savings allocations, business revenue, and business expenses. Transfers are not income or expenses. Business revenue is not personal profit.
- Offer a manual entry route that remains available when AI is unavailable.

### 4.4 AI assistant

- Parse natural language, multiple transactions, NGN, shorthand amounts (3k, 1.5m), relative dates, references, types, and likely categories.
- Support financial questions, verified-data answers, follow-up context, recap narrative, corrections, and deletion requests.
- Use structured output and validate all model output server-side. Ask a clarifying question when details are ambiguous. Never claim a write succeeded before database confirmation.
- Require confirmation before destructive actions.
- Keep prompts and retrieved context minimal; keep conversation history provider-independent and bounded.
- Use a provider-independent internal service with a common interface and normalized results. Initial provider is Anthropic; select provider/model/API key through server environment variables. Provider failures must not break manual entry or deterministic calculations.
- Keep all provider credentials off the client. Handle rate limits, exhausted credits, malformed output, timeouts, and provider errors safely.

### 4.5 Dashboard and analytics

- Show verified balance/financial position only when account data makes it reliable; separately show income, expenses, savings, recent transactions, and spending over time.
- Analytics cover category breakdowns, period comparisons, income sources, expense trends, savings rate, frequent items, largest expenses, highest earning sources, and personal/business views.
- Derive every total and percentage from persisted records via deterministic server calculations or database queries. No static production figures.
- Exclude internal transfers from income/expense totals and avoid double-counting.

### 4.6 Budgets and goals

- Allow monthly category budgets with allocated, spent, remaining, and percent consumed values.
- Show warnings as spending approaches or exceeds a budget.
- Allow named savings goals, target amounts, contribution tracking, and progress.
- Link every progress calculation to actual transactions/contributions.

### 4.7 Weekly and monthly Financial Recap

- Provide period navigation, comparison, detail by category, transaction drill-down, and export/download where practical.
- Weekly recap: income, spending, savings contributions, requested category breakdowns, highest expense, frequent items, highest income source, remaining budget, prior-week comparison, and a short behavior explanation.
- Monthly recap: income by source and comparison; expenses by requested categories; behavior and category changes; frequent items; unusual/recurring patterns; savings, savings rate, net cash flow, budget and goal progress; reliable remaining balance; business revenue, expenses, gross profit and sources; observations and nonjudgmental recommendations.
- Backend fetches the chosen and comparison periods, calculates verified metrics, and passes those facts to AI for narrative only. Transfers, savings, personal/business activity remain distinct.
- Generate on demand when scheduled jobs are unavailable. Persist reports, prevent duplicate user/period reports, and make prior reports revisitable.

### 4.8 PWA and mobile

- Include manifest, icons, installable home-screen experience, and an offline fallback limited to public shell assets. Do not cache private financial pages or API data. Support mobile chat and safe-area layouts.
- Voice entry may use available browser capabilities with a graceful fallback.

## 5. Data and architecture requirements

- Next.js App Router, TypeScript, Tailwind, Supabase PostgreSQL/Auth; use Lucide and Recharts where suitable. Retain an equivalent already-present stack only if discovered and justified.
- Initial schema considers profiles, accounts, transactions, categories, budgets, goals, conversations, messages, and recap reports, with foreign keys, exact numeric amounts, timestamps, indexes, and constraints.
- Every user-owned row is scoped to the authenticated user and protected with PostgreSQL RLS. The server uses least privilege; service-role credentials are never sent to clients.
- AI service boundary isolates provider-specific adapters. Financial records/calculations and conversation storage stay provider-independent.
- Use `.env.example` with variable names and safe placeholders only; never commit secrets.

## 6. Security and reliability requirements

- Authenticate and authorize every protected operation; enforce ownership at database and server layers.
- Validate and bound request payloads, amounts, dates, enum values, identifiers, and AI output on the server.
- Use parameterized database access, safe rendering, secure cookie/session configuration, and generic client-facing errors.
- Apply rate limits to expensive AI operations and prevent duplicate submissions/transactions with idempotency or appropriate uniqueness constraints.
- Keep secrets in server environment only. Do not log credentials, full sensitive prompts, or unnecessary financial data.
- Fail closed for inaccessible data; manual financial flows and calculations continue when AI fails.
- Provide migration/setup instructions and a security review checklist. A security review reduces risk but cannot certify the absence of all vulnerabilities.

## 7. Delivery stages and Git checkpoints

Each stage should be a separately reviewable Git commit after the stage's files and notes are complete:

1. Requirements, repository layout, design tokens, navigation, responsive shell.
2. Supabase schema, RLS, auth, profile setup.
3. Transaction management and deterministic financial domain calculations.
4. Provider-independent AI assistant and validated transaction extraction.
5. Dashboard and analytics.
6. Budgets, goals, weekly/monthly recaps and report persistence/export.
7. PWA, reliability/security hardening, deployment preparation and final review.

Keep each commit scoped to one stage or cohesive security fix. Never commit `.env` files or credentials. Record checks and unresolved issues in the relevant stage notes.

## 8. Acceptance criteria

- A user can register, authenticate, add/edit/search/filter transactions, and see saved changes reflected in dependent views.
- AI can extract multiple transactions into validated structured data, request clarification for ambiguity, and acknowledge writes only after persistence.
- Deterministic calculations correctly separate income, expense, transfer, savings, personal, and business flows; every displayed amount can be traced to records.
- Analytics, budgets, goals, and weekly/monthly recaps reflect real data and period comparisons, with transaction drill-down.
- Provider selection is configurable; a provider failure does not block manual entries or financial calculations.
- RLS prevents cross-user access; keys remain server-only; API validation, rate limiting, and destructive-action confirmation are present.
- Main journeys work on mobile and desktop and the app can be installed as a PWA.
- Setup documents accurately identify required credentials and deployment configuration; no secrets or production sample figures are committed.

## 9. Decisions pending implementation discovery

- Exact provider model and SDK version, selected through server configuration.
- Hosting platform and its scheduling support; default to on-demand recap generation if needed.
- Export format and voice-input support based on browser capability.
- Account balance semantics: only present a balance when the recorded account data supports an accurate value.
