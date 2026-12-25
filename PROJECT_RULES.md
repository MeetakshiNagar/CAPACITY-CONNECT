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

## 7. Operational & Governance Refinements
- **Optional Descriptions:** No `Description` field is mandatory anywhere in the frontend forms or backend validation schemas (courses, modules, opportunities, trainer profiles, library entries, corrective actions). Essential identifiers (titles, names, dates, URLs, misinformation report comments) remain strictly required.
- **Public Sign-In Page Hygiene:** `/login` never exposes development credentials, shared passwords, or seeded account lists. Fictional dev-only credentials live strictly in `DEV_CREDENTIALS.md`.
- **Active Issues Filters & Analytics:** Active Issues displays status filters (`All`, `Resolved`, `Unresolved`, `Readdressal Required`, `Open`, `Waiting for Responses`, `Action Taken`) with counts and percentages calculated against the active reporting scope (safely returning `0` / `0%` when empty), alongside Overall, Monthly (12-month), Yearly, and Course-Wise analytics.
- **24-Hour Minimum Readdressal Gate (Server-Side):** No issue may transition to `READDRESSAL_REQUIRED` before 24 full hours have elapsed since its original `created_at` timestamp (report aggregation never resets `created_at`). Immediate `RESOLVED` when `Y/N >= p%` remains unaffected.
- **Unified Competency Mapping & Trainer Recruitment:** Admin manages both inside one sequential workspace while keeping the concepts distinct. Eligibility remains deterministic: `(Skills group satisfied) AND (Qualifications group satisfied)` with zero ranking or auto-relaxation. Server-side assignment enforces matching role, `approval_status === 'APPROVED'`, and eligibility.
- **Admin Read-Only Trainer Library Inspection:** Admin may inspect the 7-section Trainer Library of any candidate (eligible or ineligible, `COURSE_CREATOR` or `COURSE_MENTOR`) in read-only mode. Trainers retain exclusive write access to their own library.
