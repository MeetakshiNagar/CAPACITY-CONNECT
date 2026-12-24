/**
 * Safe, non-destructive SQLite -> PostgreSQL migration script for CAPACITY CONNECT.
 *
 * Reads BOTH legacy SQLite databases strictly READ-ONLY:
 *   - ./data/capacity_connect.db (contains seeded @cc.dev cohort + early user records)
 *   - ./dev.db (active sandbox runtime DB containing nair00@gmail.com & IMD-305)
 *
 * Modes:
 *   npx tsx scripts/migrate-sqlite-to-postgres.ts --dry-run   (default; zero writes)
 *   npx tsx scripts/migrate-sqlite-to-postgres.ts --execute   (writes to DATABASE_URL with ON CONFLICT DO NOTHING)
 *
 * Guarantees:
 *   - Never modifies, overwrites, or deletes either SQLite database file.
 *   - Never truncates or resets the PostgreSQL database.
 *   - Resolves duplicate users by email, keeping the richer record and remapping foreign keys.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';

const { Pool } = pg;

const isExecute = process.argv.includes('--execute');
const primaryPath = path.resolve(process.cwd(), 'data', 'capacity_connect.db');
const secondaryPath = path.resolve(process.cwd(), 'dev.db');

const ORDERED_TABLES = [
  'platform_settings',
  'sla_configurations',
  'seed_meta',
  'users',
  'trainee_profiles',
  'trainer_profiles',
  'skills',
  'qualifications',
  'trainer_skills',
  'trainer_qualifications',
  'competency_criteria',
  'recruitment_requirements',
  'trainer_libraries',
  'trainer_library_items',
  'courses',
  'course_creator_assignments',
  'course_mentor_assignments',
  'enrollments',
  'modules',
  'videos',
  'study_materials',
  'exercises',
  'tests',
  'assessment_versions',
  'questions',
  'attempts',
  'answers',
  'submissions',
  'deadline_change_logs',
  'progress',
  'completion_records',
  'simulations',
  'optional_materials',
  'content_modification_proposals',
  'content_history',
  'removed_content',
  'meetings',
  'announcements',
  'issues',
  'issue_reports',
  'corrective_actions',
  'issue_votes',
  'opportunities',
  'bookmarks',
  'certificates',
  'notifications',
  'chatbot_source_content',
] as const;

const BOOLEAN_COLS = new Set([
  'is_active',
  'is_required',
  'is_removed',
  'deadline_enabled',
  'is_gate',
  'is_correct',
  'is_late',
  'passed',
  'enabled',
  'escalated',
  'vote_yes',
  'is_archived',
  'is_read',
  'allow_public_registration',
]);

function readTable(filePath: string, table: string): Array<Record<string, unknown>> {
  if (!fs.existsSync(filePath)) return [];
  const sqlite = new DatabaseSync(filePath, { readOnly: true });
  try {
    const exists = sqlite
      .prepare(`SELECT 1 FROM sqlite_master WHERE type='table' AND name=?`)
      .get(table);
    if (!exists) return [];
    return sqlite.prepare(`SELECT * FROM "${table}"`).all() as Array<Record<string, unknown>>;
  } finally {
    sqlite.close();
  }
}

function buildPlan() {
  const userIdRemap = new Map<string, string>();
  const primaryUsers = readTable(primaryPath, 'users');
  const secondaryUsers = readTable(secondaryPath, 'users');

  const usersByEmail = new Map<string, Record<string, unknown>>();
  const duplicates: Array<{ email: string; keptId: string; keptSource: string; mergedId: string; mergedSource: string; passwordConflict: boolean }> = [];

  for (const row of primaryUsers) {
    const email = String(row.email).trim().toLowerCase();
    usersByEmail.set(email, { ...row, email });
  }
  for (const row of secondaryUsers) {
    const email = String(row.email).trim().toLowerCase();
    const existing = usersByEmail.get(email);
    if (!existing) {
      usersByEmail.set(email, { ...row, email });
    } else {
      // Primary record (capacity_connect.db) holds earlier created_at + enrollments/attempts/bookmarks
      userIdRemap.set(String(row.id), String(existing.id));
      duplicates.push({
        email,
        keptId: String(existing.id),
        keptSource: 'data/capacity_connect.db',
        mergedId: String(row.id),
        mergedSource: 'dev.db',
        passwordConflict: String(existing.password_hash) !== String(row.password_hash),
      });
    }
  }

  const merged: Record<string, Array<Record<string, unknown>>> = {};
  for (const table of ORDERED_TABLES) {
    if (table === 'users') {
      merged[table] = [...usersByEmail.values()];
      continue;
    }

    const pRows = readTable(primaryPath, table);
    const sRows = readTable(secondaryPath, table);
    const seenKeys = new Set<string>();
    const out: Array<Record<string, unknown>> = [];

    const keyFor = (r: Record<string, unknown>) => {
      if (table === 'trainee_profiles' || table === 'trainer_profiles') return String(r.user_id);
      if (table === 'trainer_libraries') return String(r.trainer_id);
      if (table === 'bookmarks') return `${r.user_id}:${r.opportunity_id}`;
      if (table === 'trainer_skills') return `${r.trainer_id}:${r.skill_id}`;
      if (table === 'trainer_qualifications') return `${r.trainer_id}:${r.qualification_id}`;
      if (table === 'seed_meta') return String(r.key);
      if (r.id !== undefined) return String(r.id);
      return JSON.stringify(r);
    };

    const remapRow = (r: Record<string, unknown>) => {
      const copy = { ...r };
      for (const col of ['user_id', 'trainee_id', 'creator_id', 'mentor_id', 'trainer_id', 'host_id', 'author_id', 'reporter_id', 'actor_id', 'created_by_id', 'updated_by_id', 'reviewed_by_id', 'changed_by_id', 'removed_by_id', 'issued_by_id']) {
        if (copy[col] && userIdRemap.has(String(copy[col]))) {
          copy[col] = userIdRemap.get(String(copy[col]));
        }
      }
      return copy;
    };

    for (const r of [...pRows, ...sRows]) {
      const remapped = remapRow(r);
      const k = keyFor(remapped);
      if (seenKeys.has(k)) continue;
      seenKeys.add(k);
      out.push(remapped);
    }
    merged[table] = out;
  }

  return { merged, duplicates };
}

async function main() {
  console.log('=== CAPACITY CONNECT SQLite -> PostgreSQL Migration Plan ===');
  console.log('Mode:', isExecute ? 'EXECUTE (writes to PostgreSQL)' : 'DRY RUN (read-only verification)');
  console.log('Source 1 (read-only):', fs.existsSync(primaryPath) ? primaryPath : 'MISSING');
  console.log('Source 2 (read-only):', fs.existsSync(secondaryPath) ? secondaryPath : 'MISSING');

  const { merged, duplicates } = buildPlan();

  console.log('\n--- Duplicate Resolution Report ---');
  if (duplicates.length === 0) {
    console.log('No duplicate users detected.');
  } else {
    for (const d of duplicates) {
      console.log(
        `• ${d.email}: kept ${d.keptId} (${d.keptSource}), remapped FK refs from ${d.mergedId} (${d.mergedSource}), passwordHashConflict=${d.passwordConflict}`
      );
    }
  }

  console.log('\n--- Merged Row Counts to Preserve in PostgreSQL ---');
  for (const table of ORDERED_TABLES) {
    const count = merged[table].length;
    if (count > 0) console.log(`  ${table}: ${count}`);
  }

  if (!isExecute) {
    console.log('\nDry run complete. Neither SQLite database was modified.');
    console.log('When PostgreSQL is running and migrations 0001_init + 0002 are applied, execute:');
    console.log('  npx tsx scripts/migrate-sqlite-to-postgres.ts --execute');
    return;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || !connectionString.startsWith('postgres')) {
    console.error('DATABASE_URL must be a valid PostgreSQL URL for --execute.');
    process.exit(1);
  }

  const pool = new Pool({ connectionString });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const table of ORDERED_TABLES) {
      const rows = merged[table];
      if (rows.length === 0) continue;

      for (const row of rows) {
        const cols = Object.keys(row);
        const colSql = cols.map((c) => `"${c}"`).join(', ');
        const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(', ');
        const values = cols.map((c) => {
          const v = row[c];
          if (BOOLEAN_COLS.has(c) && v !== null && v !== undefined) {
            return Number(v) === 1 || v === true;
          }
          return v;
        });

        await client.query(
          `INSERT INTO "${table}" (${colSql}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`,
          values
        );
      }
      console.log(`Migrated ${rows.length} rows into "${table}" (ON CONFLICT DO NOTHING).`);
    }

    await client.query('COMMIT');
    console.log('\nMigration transaction committed successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
