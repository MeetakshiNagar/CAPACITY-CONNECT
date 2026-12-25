# IMPLEMENTATION_STATUS.md — CAPACITY CONNECT

## Product Identity
- **Product Name:** CAPACITY CONNECT
- **Tagline:** One Nation, One Education

---

## Task 1: Development Login Authentication Fix

### Root Cause
- Password hashing (`bcrypt.hashSync(DEV_PASSWORD, 10)`) in `server/db/seed.ts` and password verification (`bcrypt.compareSync(...)`) in `server/routes/auth.ts` were already compatible and valid.
- The running server previously resolved `SQLITE_DB_PATH=./dev.db` from the container environment, pointing at an unseeded SQLite database that lacked all five `@cc.dev` development evaluation accounts.
- All five development evaluation accounts already existed with valid 60-character `$2b$10$` bcrypt hashes inside `data/capacity_connect.db`.

### Fix Applied
- Updated `server/db/database.ts` to resolve the database path directly to `data/capacity_connect.db` so the server and seed script consistently use the same seeded database.
- **No accounts were deleted or recreated.**
- **No user IDs, hashes, or records were altered.**
- **Neither SQLite file (`data/capacity_connect.db` or `dev.db`) was modified or deleted.**
- **Authentication strength was preserved** (bcrypt + HTTP-only JWT cookies + CSRF verification + authoritative DB RBAC).

### Known Trade-off
- Records created exclusively inside the legacy `dev.db` file (`nair00@gmail.com` and course `IMD-305`) remain preserved untouched on disk inside `dev.db`, and are not visible while the server runs against `data/capacity_connect.db`. Both files are ready for a lossless merge once PostgreSQL is reachable (`scripts/migrate-sqlite-to-postgres.ts`).

---

## Task 2: Complete Branding Cleanup
Removed all legacy organization names and problem statement reference identifiers from every source, metadata, PDF, seed script, and documentation file:
- `src/pages/LandingPage.tsx` — hero displays exact tagline `One Nation, One Education`; footer displays `CAPACITY CONNECT — One Nation, One Education`.
- `src/pages/AuthPage.tsx` — displays exact tagline `One Nation, One Education` with no external org/reference footer.
- `src/pages/VerifyCertificatePage.tsx` — removed reference subtitle; displays `Public Certificate Registry`.
- `src/components/AppShell.tsx` — displays exact tagline `One Nation, One Education` across all five role workspaces.
- `metadata.json` — preserved `CAPACITY CONNECT`; removed external org/reference text from description.
- `index.html` and `vite.config.ts` — clean title, OpenGraph, and PWA metadata.
- `server/routes/operations.ts` — PDF certificate renders `ONE NATION, ONE EDUCATION` / `CAPACITY CONNECT` and `Verified Digital Certificate`.
- `prisma/schema.prisma`, `prisma/seed.ts`, `server/db/seed.ts` — removed legacy org/reference strings from comments and sample scholarship seed definitions.
- `README.md`, `PROJECT_RULES.md`, `IMPLEMENTATION_STATUS.md` — cleaned all documentation.

### Pre-Existing Database Record Caveat
- Because neither SQLite database file was modified during this task, the already-seeded `opp_3` row inside `data/capacity_connect.db` retains its original pre-cleanup text until either edited by an Opportunity Curator via the Opportunity Hub UI or migrated into PostgreSQL.

---

## PostgreSQL Status (Deferred Per Instructions)
- No PostgreSQL migration was executed in this task.
- `prisma/schema.prisma`, `prisma/migrations/0002_add_platform_settings_and_seed_meta/migration.sql`, `prisma/seed.ts`, and `scripts/migrate-sqlite-to-postgres.ts` remain prepared for future cutover once a live PostgreSQL server is reachable.

---

## Task 3: Nine Platform Refinements
Implemented across existing architecture without rebuilding, migrating to PostgreSQL, or deleting/resetting either SQLite database:
1. **Optional Descriptions Everywhere:** Removed mandatory description checks in forms and backend validators (`server/routes/courses.ts`, `server/routes/operations.ts`, `src/pages/CourseGovernancePages.tsx`, `src/pages/SharedModulesPages.tsx`) while keeping titles, names, dates, URLs, and misinformation report comments required.
2. **Clean Public Sign-In Page:** Removed development account lists and shared password from `src/pages/AuthPage.tsx`; documented strictly in `DEV_CREDENTIALS.md`.
3. **Active Issues Status Filters & Metrics:** Added 7 status filter cards (`All`, `Resolved`, `Unresolved`, `Readdressal Required`, `Open`, `Waiting for Responses`, `Action Taken`) with live counts and percentages (safe `0%` handling when empty) in `IssuesWorkspacePage` while preserving Overall, Monthly (12-month), Yearly, and Course-Wise analytics.
4. **24-Hour Readdressal Gate (Server-Side):** Added `getReaddressalGateInfo`, updated `evaluateIssueResolution`, and enforced the 24-hour minimum elapsed time from original `created_at` in `POST /api/issues/:id/vote` using server `Date.now()`. Preserved immediate `RESOLVED` when `Y/N >= p%` and left `created_at` untouched during report aggregation. Exposed wait metadata in `GET /api/issues` and issue cards.
5. **Competency Mapping Eligibility Filters:** Added `All Candidates`, `Eligible Candidates`, and `Ineligible Candidates` filters plus explicit missing Skills/Qualifications explanations (`missingCriteriaReasons`, `ineligibilityReasons`).
6. **Unified Competency Mapping & Trainer Recruitment Workspace:** Merged into a single Admin page (`/admin/competency`, with `/admin/recruitment` redirecting cleanly) keeping both concepts distinct across a 5-step workflow. Server-side assignment (`POST /api/admin/competency-criteria/:id/assign` and `POST /api/admin/recruitment/:id/assign`) strictly enforces role match, `approval_status === 'APPROVED'`, and deterministic competency eligibility.
7. **Admin Read-Only Trainer Library Inspection:** Enabled read-only inspection (`readOnly: true`) via `GET /api/library/trainer/:trainerUserId` and modal viewer for both eligible and ineligible Course Creators and Course Mentors.
8. **Expanded Additive Seed Data (`dev_v2`):** Extended `server/db/seed.ts` with idempotent `INSERT OR IGNORE` `dev_v2` data (guarded by `seed_meta.key = 'dev_v2'`, refused in production) adding 11 users across all 5 roles, eligible/ineligible and approved/pending trainers, populated Trainer Libraries, competency/recruitment records, 2 courses (`IMD-302`, `IMD-401`), 3 opportunities, and 5 issues covering all statuses including a live 24-hour-gated issue (`iss_wait24h_5`) and previous-year resolved issue (`iss_hist_2025`).
9. **Polished Public Homepage:** Refined `src/pages/LandingPage.tsx` with alternating `#F9F8F6` / `#FFFFFF` bands, responsive mobile navigation, metric bar, crisp icons across 6 capabilities and 5 roles, updated capability copy, Certificate Verification banner, and exact `CAPACITY CONNECT` / `One Nation, One Education` branding.
