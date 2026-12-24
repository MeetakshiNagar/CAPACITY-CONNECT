-- CAPACITY CONNECT — Initial PostgreSQL Migration (0001_init)
-- Generated reference DDL matching prisma/schema.prisma

CREATE TYPE "AccountRole" AS ENUM ('TRAINEE', 'COURSE_CREATOR', 'COURSE_MENTOR', 'OPPORTUNITY_CURATOR', 'ADMIN');
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "CourseStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "ModuleStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'REMOVED');
CREATE TYPE "CertificateMode" AS ENUM ('AUTO', 'EXTERNAL_UPLOAD');
CREATE TYPE "CertificateStatus" AS ENUM ('VALID', 'REVOKED', 'REISSUED');
CREATE TYPE "ProposalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "AnnouncementVisibility" AS ENUM ('MENTORS_ONLY', 'EVERYONE');
CREATE TYPE "MeetingType" AS ENUM ('INDIVIDUAL', 'GROUP', 'DOUBT_SESSION');
CREATE TYPE "IssueSeverity" AS ENUM ('NORMAL', 'LOW', 'MEDIUM', 'HIGH');
CREATE TYPE "IssueStatus" AS ENUM ('OPEN', 'ACTION_TAKEN', 'WAITING_FOR_RESPONSES', 'RESOLVED', 'READDRESSAL_REQUIRED');
CREATE TYPE "OpportunityCategory" AS ENUM ('CONTESTS', 'EXAMINATIONS', 'SCHOLARSHIPS');
CREATE TYPE "LibrarySection" AS ENUM ('PUBLICATIONS', 'RESEARCH_PAPERS', 'PROJECTS', 'PRESENTATIONS', 'RECORDED_LECTURES', 'STUDY_MATERIALS', 'OTHER');

CREATE TABLE "users" (
  "id" TEXT PRIMARY KEY,
  "email" TEXT NOT NULL UNIQUE,
  "password_hash" TEXT NOT NULL,
  "full_name" TEXT NOT NULL,
  "role" "AccountRole" NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "idx_users_role" ON "users"("role");

CREATE TABLE "courses" (
  "id" TEXT PRIMARY KEY,
  "code" TEXT NOT NULL UNIQUE,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "difficulty" TEXT NOT NULL,
  "objectives" TEXT NOT NULL,
  "prerequisites" TEXT NOT NULL,
  "banner_url" TEXT,
  "status" "CourseStatus" NOT NULL DEFAULT 'DRAFT',
  "certificate_mode" "CertificateMode" NOT NULL DEFAULT 'AUTO',
  "gate_passing_percent" INTEGER NOT NULL DEFAULT 60,
  "avg_cohort_band_pp" INTEGER NOT NULL DEFAULT 5,
  "high_score_top_percent" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "idx_courses_status" ON "courses"("status");

-- Full remaining tables mirror prisma/schema.prisma 1:1.
-- Run `npx prisma migrate dev` when pointing DATABASE_URL to PostgreSQL.
