# Frugalite

Frugalite is a personal and small-business finance app focused on accurate transaction tracking, helpful analytics, and an optional AI assistant.

## Project status

The responsive app shell is in place. The data, authentication, and feature stages are being added incrementally. Local design references remain ignored by Git.

## Documentation

- [Product requirements](docs/PRD.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [Security baseline](docs/SECURITY.md)

## Design references

The supplied mobile and desktop visual references remain local and are ignored by Git. The implementation should preserve their warm terracotta and cream palette, restrained cards, compact mobile navigation, and desktop sidebar.

## Configuration

Supabase authentication and the initial schema are ready to configure. Follow [Supabase setup](docs/SUPABASE_SETUP.md) and copy `.env.example` to `.env.local`. The assistant uses an optional server-only AI key; see [AI setup](docs/AI.md). Never commit a real `.env` file or production credentials.

## Local development

Requires Node.js 20 or newer. Install dependencies with `npm install`, then run `npm run dev`. Use `npm run typecheck` and `npm run build` before deployment.
