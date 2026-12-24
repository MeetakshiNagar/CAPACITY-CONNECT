# PROJECT_RULES.md — CAPACITY CONNECT

## 1. Product Identity & Branding
- **Product Name:** `CAPACITY CONNECT`
- **Tagline (EXACT):** `One Nation, One Education`

Branding rules:
- Use only `CAPACITY CONNECT` as the product name and `One Nation, One Education` as the exact tagline.
- Never combine the tagline with any external organization name or problem statement identifier.
- Do not introduce external organization names or problem statement references anywhere in UI text, metadata, PDFs, documentation, comments, or seed scripts.

## 2. Database Architecture
- **Target production architecture:** PostgreSQL with Prisma ORM (`prisma/schema.prisma`, `prisma/migrations/`).
- **Current local evaluation runtime:** Pinned to the single canonical seeded SQLite file `data/capacity_connect.db` so the running server and seed script target the same accounts and sample records.
- Neither legacy SQLite file (`data/capacity_connect.db` or `dev.db`) may be deleted, overwritten, or reset during maintenance.
- Remove SQLite runtime references only after a live PostgreSQL server is reachable, migrated, seeded/imported, and verified.
- Never invent database credentials or claim connectivity without verification.

## 3. Authentication, Security & Role Boundaries
- Exactly **5 separate single-role account types**: `TRAINEE`, `COURSE_CREATOR`, `COURSE_MENTOR`, `OPPORTUNITY_CURATOR`, `ADMIN`.
- No multi-role accounts, no role switching, no cross-role access.
- Passwords hashed with `bcryptjs` (10 salt rounds); JWT sessions stored exclusively in HTTP-only cookies (`cc_session`); zero tokens in `localStorage`/`sessionStorage`.
- CSRF protection via same-origin `Origin` check or `X-Requested-With: CapacityConnect` header.
- All authorization enforced server-side from the authoritative database role, course assignment, and enrollment records.
- Zero external AI APIs, LLM SDKs, or API keys; course chatbot uses local deterministic TF-IDF/keyword retrieval strictly for enrolled trainees.

## 4. Development Seed Rules
- Development seed scripts (`server/db/seed.ts`, `prisma/seed.ts`) refuse to run when `NODE_ENV=production`.
- Seeds are idempotent and must not overwrite or delete existing data.

## 5. Version 1 Scope Exclusions
Do not implement Student Groups, Rewards, Mentor Triage Queue, or Immutable Audit Trail/Export.

## 6. Visual Design System
- Primary dark: Charcoal Slate `#2F3E46`
- Primary accent: Terracotta `#C05621`
- Secondary accent: Sage `#52796F`
- Background: `#F9F8F6`
- Main text: `#1F2937` · Secondary text: `#6B7280`
- Warning: `#D97706` · Error: `#DC2626`
- Responsive desktop/tablet/mobile layouts with zero placeholder views.
