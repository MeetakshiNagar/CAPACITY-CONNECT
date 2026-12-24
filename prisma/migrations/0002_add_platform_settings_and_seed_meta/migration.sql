-- CAPACITY CONNECT — Additive PostgreSQL Migration (0002_add_platform_settings_and_seed_meta)
-- Non-destructive: creates platform_settings and seed_meta if not already present.

CREATE TABLE IF NOT EXISTS "platform_settings" (
  "id" TEXT PRIMARY KEY DEFAULT 'default',
  "platform_name" TEXT NOT NULL DEFAULT 'CAPACITY CONNECT',
  "tagline" TEXT NOT NULL DEFAULT 'One Nation, One Education',
  "allow_public_registration" BOOLEAN NOT NULL DEFAULT true,
  "retention_days_archived" INTEGER NOT NULL DEFAULT 365,
  "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "seed_meta" (
  "key" TEXT PRIMARY KEY,
  "applied_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO "platform_settings" ("id", "platform_name", "tagline", "allow_public_registration", "retention_days_archived")
VALUES ('default', 'CAPACITY CONNECT', 'One Nation, One Education', true, 365)
ON CONFLICT ("id") DO NOTHING;
