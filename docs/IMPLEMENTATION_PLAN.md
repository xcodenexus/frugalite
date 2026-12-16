# Implementation plan

The supplied workspace contained two local Figma reference screenshots and no application source, package manifest, or Git history. The screenshots are intentionally excluded from Git and remain available only in the local workspace. They show a warm terracotta-and-cream mobile/desktop finance app with dashboard, assistant, transactions, analytics, budgets, and settings views.

## Checkpoints

| Commit stage | Deliverable |
| --- | --- |
| 0. Requirements foundation | PRD, repository conventions, security baseline (current checkpoint) |
| 1. App shell | Next.js structure, design tokens, sidebar/mobile navigation and responsive page shell (implemented; dependency install/build verification blocked by npm registry access) |
| 2. Data/auth | Supabase schema and migrations, RLS policies, authentication and profile (implemented; live database validation pending project credentials) |
| 3. Finance core | Transaction forms/list, ownership checks, deterministic financial calculations (implemented; focused arithmetic tests pass, full app build pending dependency access) |
| 4. AI | Provider interface, initial Anthropic adapter, structured extraction and safe confirmation flow (implemented; live API check pending a user API key) |
| 5. Insights | Dashboard and analytics driven by verified records (implemented; live data validation pending Supabase project setup) |
| 6. Planning/recaps | Monthly category budgets, goal tracking through idempotent savings transactions, verified weekly/monthly recaps, profile and password settings (implemented; focused finance checks pass) |
| 7. Hardening | Session refresh proxy, production-secure auth cookies, installable manifest/icon, offline fallback limited to public shell assets, security review and deployment notes (implemented; dependency install/build and live RLS checks remain blocked on local dependencies and project credentials) |

## Repository layout target

```text
src/
  app/                 Next.js routes and layouts
  components/          Reusable visual components
  features/            Domain UI for transactions, budgets, recaps, chat
  lib/                 Auth, validation, database and shared utilities
  server/              Server-only services and provider adapters
  types/               Shared domain types
supabase/
  migrations/          Versioned SQL schema and RLS policies
docs/                  Product, architecture, security and stage notes
public/                PWA manifest and app icons
```

## Verification approach

At each stage, inspect the diff and run the checks appropriate to the changed area (type checking/build, migration/RLS inspection, and focused security review). Do not use real secrets or production financial data. The arithmetic and date tests pass. Type checking, dependency-backed builds, live provider calls, and database RLS integration checks have not run: package registry access is blocked in this environment and no Supabase project credentials were supplied. A static review cannot prove the absence of security flaws. Screenshots remain local and ignored by Git. Report checks and limitations in the corresponding commit notes.
