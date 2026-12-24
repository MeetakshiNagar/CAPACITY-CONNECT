# CAPACITY CONNECT — One Nation, One Education

Integrated education and capacity-building web application developed for **Problem Statement SIH2026075** (**InAmigos Foundation**).

CAPACITY CONNECT unifies five strictly separated single-role account experiences on a shared relational database, authentication layer, notification system, and REST API:

- **Trainee** (`TRAINEE`) — catalogue discovery (`All` / `Enrolled` / `Not Enrolled`), immediate enrollment, module workspace, timed MCQ tests, single-attempt exercises, cohort time analytics, interactive simulations, offline PWA caching & queued submissions, local TF-IDF course assistant, issue reporting & resolution voting, opportunity bookmarks, and downloadable QR-verified certificates.
- **Course Creator** (`COURSE_CREATOR`) — course creation, governance, Mentor assignment, exclusive gate passing criteria and published module metadata control, modification/removal proposal approval queue, certificate mode management, Trainer Library, and issue tracking.
- **Course Mentor** (`COURSE_MENTOR`) — draft module authoring, explicit module publication, videos/materials/exercises/tests, module reordering, independent deadline changes with audit history, simulations & optional materials, change/removal proposals, meetings, `MENTORS_ONLY` / `EVERYONE` announcements, and Trainer Library.
- **Opportunity Curator** (`OPPORTUNITY_CURATOR`) — shared CRUD management of contests, examinations, and scholarships across all curators (Admins are strictly read-only).
- **Administrator** (`ADMIN`) — user management and trainer approvals, read-only course oversight, independent deterministic **Competency Mapping**, separate **Trainer Recruitment**, SLA & severity threshold configuration, overdue SLA escalations, and platform analytics.

## Security & Scope Safeguards
- **Single-role accounts** with HTTP-only JWT cookies (`cc_session`), no tokens in `localStorage`, and CSRF origin/header verification.
- **Server-side RBAC** re-validating roles and course ownership/enrollment on every API route.
- **Zero external AI APIs or LLM keys**: the course chatbot runs local deterministic TF-IDF/keyword retrieval strictly for enrolled trainees.
- **Validated file uploads** with MIME/extension/size allowlists and path-confinement checks on downloads.
- **Version 1 Exclusions respected**: Student Groups, Rewards, Mentor Triage Queue, and Immutable Audit Trail/Export are intentionally omitted.

## Database Architecture (Important Note)
- **Local / Sandbox Runtime**: Uses Node 22 built-in `node:sqlite` (`DatabaseSync`) storing persistent relational data with foreign keys, transactions, and indexes at `data/capacity_connect.db`.
- **Production PostgreSQL Blueprint**: Full normalized Prisma schema (`/prisma/schema.prisma`) and SQL migration (`/prisma/migrations/0001_init/migration.sql`) are included for PostgreSQL deployment.

## Local Development Workflow
1. Copy `.env.example` to `.env` and set a strong `JWT_SECRET` for production use.
2. Install dependencies: `npm install`
3. Seed development-only sample data (never runs when `NODE_ENV=production`): `npm run seed`
4. Start the unified Express + Vite dev server on port 3000: `npm run dev`
5. Run automated business-logic tests: `npm test`
6. Type-check and build for production: `npm run lint && npm run build`

See `DEV_CREDENTIALS.md` for fictional development-only test accounts across all 5 roles, and `API_DOCS.md` for the full REST API reference.

## Unconfigured Production Integrations
This environment runs locally without provisioning the following external services. Configure them before deploying to production:
- **PostgreSQL Server & Prisma Migration**: Set `DATABASE_URL` and execute `npx prisma migrate deploy` to replace the embedded SQLite runtime file.
- **Object Storage (S3 / GCS)**: Uploaded Trainer Library files and external certificates are currently stored on the local filesystem under `UPLOAD_DIR`.
- **SMTP / Transactional Email**: Notifications are persisted in-app; outbound email delivery is not configured.
- **Persistent Secrets & HTTPS Reverse Proxy**: Provide a high-entropy `JWT_SECRET` via environment secret management and terminate TLS so `Secure; SameSite=None` cookies operate reliably across domains.
