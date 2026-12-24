/**
 * Idempotent PostgreSQL development-only seed script for CAPACITY CONNECT.
 * Tagline: One Nation, One Education
 *
 * Refuses to execute when NODE_ENV=production.
 * Never deletes or resets existing PostgreSQL records (uses ON CONFLICT DO NOTHING).
 * Requires DATABASE_URL pointing to a reachable PostgreSQL server.
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import pg from 'pg';

const { Pool } = pg;

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to run development seed script in production environment.');
  process.exit(1);
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString || !connectionString.startsWith('postgres')) {
  console.error('DATABASE_URL must be set to a valid PostgreSQL connection string.');
  process.exit(1);
}

const DEV_PASSWORD = 'CcDevUser!2026';

async function main() {
  const pool = new Pool({ connectionString });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const hash = bcrypt.hashSync(DEV_PASSWORD, 10);
    const now = new Date();
    const daysAgo = (d: number) => new Date(now.getTime() - d * 86400 * 1000).toISOString();
    const daysAhead = (d: number) => new Date(now.getTime() + d * 86400 * 1000).toISOString();
    const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
    const hoursAhead = (h: number) => new Date(now.getTime() + h * 3600 * 1000).toISOString();

    // Ensure default platform configuration & SLA thresholds exist
    await client.query(
      `INSERT INTO platform_settings (id, platform_name, tagline, allow_public_registration, retention_days_archived, updated_at)
       VALUES ('default', 'CAPACITY CONNECT', 'One Nation, One Education', true, 365, NOW())
       ON CONFLICT (id) DO NOTHING`
    );
    await client.query(
      `INSERT INTO sla_configurations (id, threshold_x, threshold_y, threshold_z, normal_hours, low_hours, medium_hours, high_hours, required_yes_percent, min_response_percent)
       VALUES ('default', 1, 3, 6, 120, 72, 48, 24, 60, 50)
       ON CONFLICT (id) DO NOTHING`
    );

    const users: Array<[string, string, string, string]> = [
      ['usr_admin_1', 'admin@cc.dev', 'Rajeshwar Iyer', 'ADMIN'],
      ['usr_creator_1', 'dr.sanjay.mehta@cc.dev', 'Dr. Sanjay Mehta', 'COURSE_CREATOR'],
      ['usr_creator_2', 'dr.kavita.rao@cc.dev', 'Dr. Kavita Rao', 'COURSE_CREATOR'],
      ['usr_mentor_1', 'prof.vikram.singh@cc.dev', 'Prof. Vikram Singh', 'COURSE_MENTOR'],
      ['usr_mentor_2', 'dr.neha.joshi@cc.dev', 'Dr. Neha Joshi', 'COURSE_MENTOR'],
      ['usr_mentor_3', 'sunil.bhat@cc.dev', 'Sunil Bhat', 'COURSE_MENTOR'],
      ['usr_curator_1', 'rita.sharma@cc.dev', 'Rita Sharma', 'OPPORTUNITY_CURATOR'],
      ['usr_curator_2', 'kiran.desai@cc.dev', 'Kiran Desai', 'OPPORTUNITY_CURATOR'],
      ['usr_trainee_1', 'ananya.verma@cc.dev', 'Ananya Verma', 'TRAINEE'],
      ['usr_trainee_2', 'rohan.kulkarni@cc.dev', 'Rohan Kulkarni', 'TRAINEE'],
      ['usr_trainee_3', 'priya.nair@cc.dev', 'Priya Nair', 'TRAINEE'],
      ['usr_trainee_4', 'dev.patel@cc.dev', 'Dev Patel', 'TRAINEE'],
      ['usr_trainee_5', 'meera.iyer@cc.dev', 'Meera Iyer', 'TRAINEE'],
      ['usr_trainee_6', 'arjun.das@cc.dev', 'Arjun Das', 'TRAINEE'],
    ];

    for (const [id, email, name, role] of users) {
      await client.query(
        `INSERT INTO users (id, email, password_hash, full_name, role, is_active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5::"AccountRole", true, $6, $7)
         ON CONFLICT (email) DO NOTHING`,
        [id, email, hash, name, role, daysAgo(45), daysAgo(1)]
      );
    }

    // Trainee profiles
    const trainees: Array<[string, string, string, string, string, number]> = [
      ['tp_1', 'usr_trainee_1', 'Pune Agricultural Met Cell', 'Maharashtra', 'Early-career meteorological observer focusing on synoptic charts.', 40],
      ['tp_2', 'usr_trainee_2', 'Coastal Hazard Centre', 'Odisha', 'Disaster preparedness fellow studying cyclone advisories.', 38],
      ['tp_3', 'usr_trainee_3', 'Kerala Climate Hub', 'Kerala', 'Junior analyst for monsoon onset verification.', 36],
      ['tp_4', 'usr_trainee_4', 'Gujarat Hydro-Met Unit', 'Gujarat', 'Rain-gauge network technician.', 34],
      ['tp_5', 'usr_trainee_5', 'Tamil Nadu Agromet', 'Tamil Nadu', 'Atmospheric sciences graduate trainee.', 32],
      ['tp_6', 'usr_trainee_6', 'Assam Flood Forecasting Wing', 'Assam', 'Hydro-meteorological modeling trainee.', 30],
    ];
    for (const [id, userId, org, state, bio, d] of trainees) {
      await client.query(
        `INSERT INTO trainee_profiles (id, user_id, organization, state, bio, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id) DO NOTHING`,
        [id, userId, org, state, bio, daysAgo(d)]
      );
    }

    // Trainer profiles & libraries
    const trainers: Array<[string, string, string, string, string, string, number, number]> = [
      ['tr_c1', 'usr_creator_1', 'Senior Scientist & Lead Architect', 'Synoptic Forecasting Division', 'Designs national-level meteorological capacity-building curricula.', 'APPROVED', 16, 60],
      ['tr_c2', 'usr_creator_2', 'Principal Investigator', 'Satellite Meteorology Unit', 'Specializes in INSAT-3D/3DR imagery and monsoon systems.', 'APPROVED', 13, 58],
      ['tr_m1', 'usr_mentor_1', 'Associate Professor & Field Mentor', 'National Weather Training Centre', 'Mentors operational forecasters on chart plotting and radar interpretation.', 'APPROVED', 11, 55],
      ['tr_m2', 'usr_mentor_2', 'Research Scientist & Mentor', 'Tropical Cyclone Division', 'Guides trainees through satellite cloud classification and advisories.', 'APPROVED', 8, 52],
      ['tr_m3', 'usr_mentor_3', 'Junior Observer (Applicant)', 'Regional Observation Desk', 'Candidate awaiting competency review for mentor assignment.', 'PENDING', 2, 10],
    ];
    for (const [id, userId, des, dept, bio, status, yrs, d] of trainers) {
      await client.query(
        `INSERT INTO trainer_profiles (id, user_id, designation, department, bio, approval_status, years_exp, created_at)
         VALUES ($1, $2, $3, $4, $5, $6::"ApprovalStatus", $7, $8)
         ON CONFLICT (user_id) DO NOTHING`,
        [id, userId, des, dept, bio, status, yrs, daysAgo(d)]
      );
      await client.query(
        `INSERT INTO trainer_libraries (id, trainer_id) VALUES ($1, $2) ON CONFLICT (trainer_id) DO NOTHING`,
        [id.replace('tr_', 'lib_'), userId]
      );
    }

    // Skills & Qualifications
    for (const [id, name] of [
      ['sk_synoptic', 'Synoptic Analysis'],
      ['sk_nwp', 'Numerical Weather Prediction'],
      ['sk_satellite', 'Satellite Remote Sensing'],
      ['sk_radar', 'Doppler Radar Interpretation'],
      ['sk_curriculum', 'Curriculum Design'],
      ['sk_gis', 'GIS Mapping'],
      ['sk_python', 'Python Climate Analysis'],
    ]) {
      await client.query(
        `INSERT INTO skills (id, name) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING`,
        [id, name]
      );
    }

    for (const [id, name] of [
      ['ql_phd_met', 'PhD Atmospheric Science'],
      ['ql_msc_met', 'MSc Meteorology'],
      ['ql_btech', 'BTech Environmental Engineering'],
      ['ql_imd_cert', 'IMD Grade-I Forecaster Certification'],
      ['ql_net', 'UGC-NET Earth Sciences'],
    ]) {
      await client.query(
        `INSERT INTO qualifications (id, name) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING`,
        [id, name]
      );
    }

    // Courses
    await client.query(
      `INSERT INTO courses (id, code, title, description, category, difficulty, objectives, prerequisites, banner_url, status, certificate_mode, gate_passing_percent, avg_cohort_band_pp, high_score_top_percent, created_at, updated_at)
       VALUES
         ('crs_imd_101', 'IMD-101', 'Synoptic Meteorology & Weather Analysis', 'Foundational operational training covering SYNOP decoding, isobar plotting, and pressure gradient dynamics.', 'Synoptic Meteorology', 'Foundational', 'Decode WMO SYNOP station reports; Construct MSL pressure isobar charts; Identify frontal troughs and ridges.', 'Basic undergraduate physics and pressure units (hPa).', '/src/assets/images/course_synoptic_weather_1798133612725.jpg', 'PUBLISHED'::"CourseStatus", 'AUTO'::"CertificateMode", 60, 5, 1, $1, $2),
         ('crs_imd_204', 'IMD-204', 'Satellite Meteorology & Monsoon Forecasting', 'Intermediate curriculum on geostationary weather satellite imagery, monsoon onset indicators, and cyclone classification.', 'Remote Sensing', 'Intermediate', 'Interpret visible vs thermal IR cloud signatures; Track Bay of Bengal monsoon depressions.', 'Completion of IMD-101 or equivalent synoptic experience.', '/src/assets/images/course_satellite_meteorology_1798133614836.jpg', 'PUBLISHED'::"CourseStatus", 'EXTERNAL_UPLOAD'::"CertificateMode", 65, 5, 1, $3, $4),
         ('crs_imd_099', 'IMD-099', 'Legacy Monsoon Station Archiving', 'Archived reference cohort covering paper-ledger climatology digitization standards.', 'Climatology', 'Foundational', 'Preserve historical rainfall registers; Validate station metadata continuity.', 'None', '/src/assets/images/course_disaster_forecasting_1798133615177.jpg', 'ARCHIVED'::"CourseStatus", 'AUTO'::"CertificateMode", 60, 5, 1, $5, $6)
       ON CONFLICT (id) DO NOTHING`,
      [daysAgo(40), daysAgo(2), daysAgo(35), daysAgo(3), daysAgo(120), daysAgo(10)]
    );

    // Sample verified certificate
    await client.query(
      `INSERT INTO certificates (id, certificate_hash, user_id, course_id, mode_issued, status, issued_by_id, issued_at, updated_at)
       VALUES ('cert_1', 'CC2026A7F49E12B8D301C58E4409F1AB', 'usr_trainee_1', 'crs_imd_099', 'AUTO'::"CertificateMode", 'VALID'::"CertificateStatus", 'usr_creator_1', $1, $1)
       ON CONFLICT (certificate_hash) DO NOTHING`,
      [daysAgo(50)]
    );

    // Sample opportunities (4 records)
    await client.query(
      `INSERT INTO opportunities (id, title, description, category, organization, deadline_at, link_url, is_archived, created_by_id, created_at, updated_at)
       VALUES
         ('opp_1', 'National Monsoon Prediction Challenge 2026', 'Submit ensemble rainfall forecast verification metrics using open gridded datasets.', 'CONTESTS'::"OpportunityCategory", 'Indian Meteorological Society', $1, 'https://mausam.imd.gov.in/', false, 'usr_curator_1', $5, $5),
         ('opp_2', 'Scientific Assistant (Meteorology) Qualifying Exam Notice', 'Preparatory guidance and official syllabus registration window for national meteorological service recruitment.', 'EXAMINATIONS'::"OpportunityCategory", 'National Weather Board', $2, 'https://ssc.gov.in/', false, 'usr_curator_1', $6, $6),
         ('opp_3', 'Young Climate Fellow Scholarship', 'Annual fellowship stipend supporting rural hydro-meteorological observers pursuing applied atmospheric diplomas.', 'SCHOLARSHIPS'::"OpportunityCategory", 'National Climate Fellowship Programme', $3, 'https://mausamjournal.imd.gov.in/', false, 'usr_curator_2', $7, $7),
         ('opp_4', 'Satellite Cloud Classification Hackathon', 'Interpret historical INSAT-3D infrared frames to tag convective clusters with minimal latency.', 'CONTESTS'::"OpportunityCategory", 'Space & Atmosphere Consortium', $4, 'https://satellite.imd.gov.in/', false, 'usr_curator_2', $8, $8)
       ON CONFLICT (id) DO NOTHING`,
      [daysAhead(30), daysAhead(45), daysAhead(22), daysAhead(16), daysAgo(15), daysAgo(12), daysAgo(10), daysAgo(6)]
    );

    // Sample overdue & voting issues
    await client.query(
      `INSERT INTO issues (id, course_id, content_type, content_id, content_title, category, status, severity, sla_due_at, escalated, created_at, updated_at)
       VALUES
         ('iss_overdue_1', 'crs_imd_101', 'VIDEO', 'vid_101_1b', 'Barometric Tendency & Pressure Codes', 'Audio / Technical Error', 'OPEN'::"IssueStatus", 'LOW'::"IssueSeverity", $1, false, $2, $3),
         ('iss_vote_2', 'crs_imd_101', 'QUESTION', 'q_t1_1', 'SYNOP pressure group reading 9940', 'Misinformation', 'WAITING_FOR_RESPONSES'::"IssueStatus", 'NORMAL'::"IssueSeverity", $4, false, $5, $6)
       ON CONFLICT (id) DO NOTHING`,
      [hoursAgo(36), daysAgo(7), daysAgo(6), hoursAhead(60), daysAgo(3), daysAgo(1)]
    );

    // Idempotent seed marker
    await client.query(
      `INSERT INTO seed_meta (key, applied_at) VALUES ('pg_dev_v1', NOW())
       ON CONFLICT (key) DO NOTHING`
    );

    await client.query('COMMIT');
    console.log('Idempotent PostgreSQL development seed complete (pg_dev_v1).');
    console.log('For full historical cohort/module records migrated from SQLite, run: npx tsx scripts/migrate-sqlite-to-postgres.ts --execute');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('PostgreSQL seed failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
