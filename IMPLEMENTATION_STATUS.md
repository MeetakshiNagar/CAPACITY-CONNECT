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
