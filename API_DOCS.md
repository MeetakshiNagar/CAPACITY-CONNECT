# CAPACITY CONNECT — REST API Reference

Base URL: `/api`
Authentication: HTTP-only JWT cookie (`cc_session`). All mutating requests require either a same-origin `Origin`/`Referer` header or `X-Requested-With: CapacityConnect` (CSRF guard).
No authentication tokens are ever returned to `localStorage`.

## Health
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Liveness check (`{ status: "ok" }`). |

## Authentication & Notifications (`/api/auth`)
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Register a single-role account (`TRAINEE`, `COURSE_CREATOR`, `COURSE_MENTOR`, `OPPORTUNITY_CURATOR`). Trainer accounts default to pending Admin approval. |
| POST | `/api/auth/login` | Public | Authenticate email + password via bcrypt and set HTTP-only JWT cookie. |
| POST | `/api/auth/logout` | Any | Clear session cookie. |
| GET | `/api/auth/me` | Public/Auth | Return active user & profile from DB (or `{ user: null }`). |
| GET | `/api/auth/notifications` | Auth | Persistent notifications for the authenticated user. |
| POST | `/api/auth/notifications/:id/read` | Auth | Mark one notification as read. |
| POST | `/api/auth/notifications/read-all` | Auth | Mark all user notifications as read. |

## Courses, Governance & Content Approvals (`/api/courses`)
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/courses/public` | Public | Published, non-archived courses (public summary only). |
| GET | `/api/courses/catalogue?filter=ALL\|ENROLLED\|NOT_ENROLLED` | `TRAINEE` | Published non-archived courses; enrolled courses remain visible with enrollment state. |
| GET | `/api/courses/enrolled` | `TRAINEE` | Enrolled courses with module completion progress. |
| POST | `/api/courses/:id/enroll` | `TRAINEE` | Immediate enrollment (blocks archived courses). |
| GET | `/api/courses/managed` | `COURSE_CREATOR`, `COURSE_MENTOR` | Courses owned by Creator or assigned to Mentor. |
| GET | `/api/courses/:id/details` | Public/Auth | Public metadata only for unenrolled users; full modules/assessments/simulations for enrolled trainees, assigned trainers, or read-only Admin. |
| POST | `/api/courses` | `COURSE_CREATOR` | Create a new course (title, objectives, difficulty, gate criteria, certificate mode). |
| PATCH | `/api/courses/:id` | Assigned `COURSE_CREATOR` | Edit course metadata, gate passing criteria, archive toggle, or certificate mode (never replaces previously issued certificates). |
| GET | `/api/courses/:id/mentors/available` | Assigned `COURSE_CREATOR` | Approved Mentors eligible for assignment. |
| POST | `/api/courses/:id/mentors` | Assigned `COURSE_CREATOR` | Assign a Mentor to the course. |
| DELETE | `/api/courses/:id/mentors/:mentorId` | Assigned `COURSE_CREATOR` | Remove a Mentor from the course. |
| GET | `/api/courses/:id/performance` | Assigned Creator / Mentor / Admin | Aggregated trainee completion and assessment metrics. |
| POST | `/api/courses/:id/modules` | Assigned `COURSE_MENTOR` | Create a draft module (hidden from trainees until explicitly published). |
| POST | `/api/courses/:id/modules/reorder` | Assigned `COURSE_MENTOR` | Reorder course modules. |
| POST | `/api/courses/modules/:moduleId/publish` | Assigned `COURSE_MENTOR` | Explicitly publish a draft module. |
| PATCH | `/api/courses/modules/:moduleId/meta` | Assigned `COURSE_CREATOR` (published) / Mentor (draft) | Update module description and learning objectives. |
| POST | `/api/courses/modules/:moduleId/videos` | Assigned `COURSE_MENTOR` | Add video item. |
| POST | `/api/courses/modules/:moduleId/materials` | Assigned `COURSE_MENTOR` | Add study material. |
| POST | `/api/courses/modules/:moduleId/exercises` | Assigned `COURSE_MENTOR` | Add single-attempt MCQ exercise. |
| POST | `/api/courses/modules/:moduleId/tests` | Assigned `COURSE_MENTOR` | Add timed MCQ test with marks & time limit. |
| PATCH | `/api/courses/assessments/:type/:id/deadline` | Assigned `COURSE_MENTOR` | Update deadline independently and record deadline audit entry. |
| POST | `/api/courses/:id/simulations` | Assigned Creator / Mentor | Add built-in or allowlisted HTTPS simulation. |
| POST | `/api/courses/:id/optional-materials` | Assigned Creator / Mentor | Add optional enrichment resource (excluded from completion). |
| POST | `/api/courses/proposals` | Assigned `COURSE_MENTOR` | Submit modification or removal proposal for published content (removal requires reason). |
| GET | `/api/courses/proposals/list` | `COURSE_CREATOR`, `COURSE_MENTOR` | List Creator incoming proposals or Mentor outgoing proposals. |
| POST | `/api/courses/proposals/:id/review` | Assigned `COURSE_CREATOR` | Approve or reject proposal (Creator cannot self-approve; updates `assessment_versions` for unsubmitted/started attempts only). |
| GET | `/api/courses/:id/history` | Assigned Creator / Mentor / Admin | Content modification and removed content history. |

## Learning, Assessments, Offline & Chatbot (`/api`)
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/trainee/dashboard` | `TRAINEE` | Enrolled progress, upcoming deadlines, announcements, opportunities, recent materials. |
| POST | `/api/videos/:id/open` | Enrolled `TRAINEE` | Mark video completed on open (no watch-time tracking). |
| POST | `/api/assessments/:type/:id/start` | Enrolled `TRAINEE` | Issue server `attempt_token` (1 attempt enforced; correct answers stripped). |
| POST | `/api/assessments/:type/:id/submit` | Enrolled `TRAINEE` | Idempotent submission with HTTP `409` version-conflict detection; auto-completes module/course & issues `AUTO` certificate when eligible. |
| GET | `/api/assessments/:type/:id/result` | Enrolled `TRAINEE` | View submitted attempt results and feedback. |
| GET | `/api/tests/:id/analytics` | Enrolled `TRAINEE` | Per-question time comparison (`Current Trainee`, `Avg Cohort ±band pp`, `Top % with ties`). |
| GET | `/api/courses/:id/offline-bundle` | Enrolled `TRAINEE` | Authorized syllabus, notes, FAQs, glossary for IndexedDB offline storage. |
| POST | `/api/courses/:id/chatbot` | Enrolled `TRAINEE` only | Local deterministic TF-IDF/keyword retrieval over course content (ephemeral; returns `403` to trainers/admin). |

## Communication, Issues, Opportunities & Certificates (`/api`)
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET/POST | `/api/courses/:id/meetings` | Enrolled / Assigned | Individual, group, and doubt session scheduling. |
| GET/POST | `/api/courses/:id/announcements` | Enrolled / Assigned | Backend filters `MENTORS_ONLY` from trainees and creators. |
| GET | `/api/issues` | Auth | Role-scoped list of issues with SLA remaining/overdue state. |
| POST | `/api/issues/report` | Enrolled `TRAINEE` | Report issue linked to content/test question (comment required for `Misinformation`); aggregates by `(course, type, id, category)`. |
| POST | `/api/issues/:id/action` | Assigned Creator / Mentor | Record corrective action and notify original reporters. |
| POST | `/api/issues/:id/vote` | Original Reporter | Submit `YES` or `NO` vote; applies exact integer/rational transition rules. |
| GET | `/api/issues/analytics` | Creator / Mentor / Admin | Overall, 12-month monthly, yearly, and course-wise metrics. |
| GET | `/api/opportunities` | Auth | Browse opportunities with bookmark state. |
| POST/PATCH/POST archive | `/api/opportunities`, `/:id`, `/:id/archive` | `OPPORTUNITY_CURATOR` only | Shared Curator CRUD (`ADMIN` receives `403`). |
| POST | `/api/opportunities/:id/bookmark` | `TRAINEE` | Toggle persistent bookmark. |
| GET | `/api/certificates/mine` | `TRAINEE` | Trainee's earned certificates. |
| GET | `/api/certificates/course/:courseId` | Assigned Creator / Mentor / Admin | Issued certificates and eligible trainees for upload/status actions. |
| POST | `/api/certificates/upload` | Assigned Creator / Mentor | Upload `EXTERNAL_UPLOAD` certificate file (PDF/PNG/JPG validated). |
| PATCH | `/api/certificates/:id/status` | Assigned Creator / Mentor | Update status (`VALID`, `REVOKED`, `REISSUED`). |
| GET | `/api/certificates/:id/download` | Owner Trainee / Assigned Trainer / Admin | Download generated PDF with embedded QR code or uploaded certificate file. |
| GET | `/api/verify/:hash` | Public | Public verification lookup for certificate hashes. |

## Trainer Library & Admin Governance (`/api`)
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET/POST/PATCH/DELETE | `/api/library/...` | Trainers (own) / Admin (read-only) | 7-section Trainer Library with validated file upload and path-confined download. |
| GET | `/api/admin/overview` | `ADMIN` | Platform summary metrics and overdue SLA escalations. |
| GET/PATCH | `/api/admin/users`, `/:id/approval` | `ADMIN` | User list and trainer approval management. |
| GET | `/api/admin/courses` | `ADMIN` | Read-only oversight of all courses. |
| GET/POST | `/api/admin/competency`, `/api/admin/competency/evaluate` | `ADMIN` | Deterministic independent Competency Mapping (`Skills AND Qualifications`, no ranking). |
| GET/POST/POST assign | `/api/admin/recruitment/...` | `ADMIN` | Separate Trainer Recruitment workflow and assignment. |
| GET/PATCH | `/api/admin/sla-config`, `/api/admin/settings` | `ADMIN` | Configure severity thresholds (`x<y<z`), voting (`p`, `m`), SLA hours, and analytics cohorts. |
