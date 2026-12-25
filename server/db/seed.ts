/**
 * Development-only seed script for CAPACITY CONNECT (One Nation, One Education).
 * NEVER runs automatically in production.
 * Run manually with: npm run seed
 */
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { db, initSchema, withTransaction } from './database.ts';

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to run development seed script in production environment.');
  process.exit(1);
}

initSchema();

const hasDevV1 = Boolean(db.prepare(`SELECT key FROM seed_meta WHERE key = 'dev_v1'`).get());
const hasDevV2 = Boolean(db.prepare(`SELECT key FROM seed_meta WHERE key = 'dev_v2'`).get());
const hasDevV3 = Boolean(db.prepare(`SELECT key FROM seed_meta WHERE key = 'dev_v3'`).get());

// Backfill cc_both_nowcast safely if earlier CHECK constraint prevented its insertion
db.prepare(`
  INSERT OR IGNORE INTO competency_criteria (id, target_role, title, skills_logic, skills_json, qualifications_logic, qualifications_json, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`).run(
  'cc_both_nowcast',
  'BOTH',
  'Severe Weather & Radar Faculty Pool',
  'OR',
  JSON.stringify(['Doppler Radar Interpretation', 'Satellite Remote Sensing', 'Severe Weather Nowcasting']),
  'OR',
  JSON.stringify(['MSc Meteorology', 'PhD Atmospheric Science']),
  new Date(Date.now() - 6 * 86400 * 1000).toISOString()
);

if (hasDevV1 && hasDevV2 && hasDevV3) {
  console.log('Development seeds dev_v1, dev_v2, and dev_v3 already applied. Skipping (idempotent).');
  process.exit(0);
}

const DEV_PASSWORD = 'CcDevUser!2026';
const hash = bcrypt.hashSync(DEV_PASSWORD, 10);

const now = new Date();
const daysAgo = (d: number) => new Date(now.getTime() - d * 86400 * 1000).toISOString();
const daysAhead = (d: number) => new Date(now.getTime() + d * 86400 * 1000).toISOString();
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
const hoursAhead = (h: number) => new Date(now.getTime() + h * 3600 * 1000).toISOString();

if (!hasDevV1) {
withTransaction(() => {
  const insUser = db.prepare(`
    INSERT OR IGNORE INTO users (id, email, password_hash, full_name, role, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?)
  `);

  const users = [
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
    insUser.run(id, email, hash, name, role, daysAgo(45), daysAgo(1));
  }

  // Trainee Profiles
  const insTrainee = db.prepare(`
    INSERT OR IGNORE INTO trainee_profiles (id, user_id, organization, state, bio, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insTrainee.run('tp_1', 'usr_trainee_1', 'Pune Agricultural Met Cell', 'Maharashtra', 'Early-career meteorological observer focusing on synoptic charts.', daysAgo(40));
  insTrainee.run('tp_2', 'usr_trainee_2', 'Coastal Hazard Centre', 'Odisha', 'Disaster preparedness fellow studying cyclone advisories.', daysAgo(38));
  insTrainee.run('tp_3', 'usr_trainee_3', 'Kerala Climate Hub', 'Kerala', 'Junior analyst for monsoon onset verification.', daysAgo(36));
  insTrainee.run('tp_4', 'usr_trainee_4', 'Gujarat Hydro-Met Unit', 'Gujarat', 'Rain-gauge network technician.', daysAgo(34));
  insTrainee.run('tp_5', 'usr_trainee_5', 'Tamil Nadu Agromet', 'Tamil Nadu', 'Atmospheric sciences graduate trainee.', daysAgo(32));
  insTrainee.run('tp_6', 'usr_trainee_6', 'Assam Flood Forecasting Wing', 'Assam', 'Hydro-meteorological modeling trainee.', daysAgo(30));

  // Skills & Qualifications
  const skills = [
    ['sk_synoptic', 'Synoptic Analysis'],
    ['sk_nwp', 'Numerical Weather Prediction'],
    ['sk_satellite', 'Satellite Remote Sensing'],
    ['sk_radar', 'Doppler Radar Interpretation'],
    ['sk_curriculum', 'Curriculum Design'],
    ['sk_gis', 'GIS Mapping'],
    ['sk_python', 'Python Climate Analysis'],
  ];
  const insSkill = db.prepare(`INSERT OR IGNORE INTO skills (id, name) VALUES (?, ?)`);
  for (const [id, name] of skills) insSkill.run(id, name);

  const quals = [
    ['ql_phd_met', 'PhD Atmospheric Science'],
    ['ql_msc_met', 'MSc Meteorology'],
    ['ql_btech', 'BTech Environmental Engineering'],
    ['ql_imd_cert', 'IMD Grade-I Forecaster Certification'],
    ['ql_net', 'UGC-NET Earth Sciences'],
  ];
  const insQual = db.prepare(`INSERT OR IGNORE INTO qualifications (id, name) VALUES (?, ?)`);
  for (const [id, name] of quals) insQual.run(id, name);

  // Trainer Profiles
  const insTrainer = db.prepare(`
    INSERT OR IGNORE INTO trainer_profiles (id, user_id, designation, department, bio, approval_status, years_exp, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insTrainer.run('tr_c1', 'usr_creator_1', 'Senior Scientist & Lead Architect', 'Synoptic Forecasting Division', 'Designs national-level meteorological capacity-building curricula.', 'APPROVED', 16, daysAgo(60));
  insTrainer.run('tr_c2', 'usr_creator_2', 'Principal Investigator', 'Satellite Meteorology Unit', 'Specializes in INSAT-3D/3DR imagery and monsoon systems.', 'APPROVED', 13, daysAgo(58));
  insTrainer.run('tr_m1', 'usr_mentor_1', 'Associate Professor & Field Mentor', 'National Weather Training Centre', 'Mentors operational forecasters on chart plotting and radar interpretation.', 'APPROVED', 11, daysAgo(55));
  insTrainer.run('tr_m2', 'usr_mentor_2', 'Research Scientist & Mentor', 'Tropical Cyclone Division', 'Guides trainees through satellite cloud classification and advisories.', 'APPROVED', 8, daysAgo(52));
  insTrainer.run('tr_m3', 'usr_mentor_3', 'Junior Observer (Applicant)', 'Regional Observation Desk', 'Candidate awaiting competency review for mentor assignment.', 'PENDING', 2, daysAgo(10));

  const insTSkill = db.prepare(`INSERT OR IGNORE INTO trainer_skills (trainer_id, skill_id) VALUES (?, ?)`);
  ['sk_synoptic', 'sk_nwp', 'sk_curriculum'].forEach((s) => insTSkill.run('tr_c1', s));
  ['sk_satellite', 'sk_nwp', 'sk_curriculum', 'sk_python'].forEach((s) => insTSkill.run('tr_c2', s));
  ['sk_synoptic', 'sk_radar', 'sk_gis'].forEach((s) => insTSkill.run('tr_m1', s));
  ['sk_satellite', 'sk_synoptic', 'sk_python'].forEach((s) => insTSkill.run('tr_m2', s));
  ['sk_gis'].forEach((s) => insTSkill.run('tr_m3', s)); // Intentionally ineligible for strict criteria

  const insTQual = db.prepare(`INSERT OR IGNORE INTO trainer_qualifications (trainer_id, qualification_id) VALUES (?, ?)`);
  ['ql_phd_met', 'ql_imd_cert'].forEach((q) => insTQual.run('tr_c1', q));
  ['ql_phd_met', 'ql_net'].forEach((q) => insTQual.run('tr_c2', q));
  ['ql_msc_met', 'ql_imd_cert'].forEach((q) => insTQual.run('tr_m1', q));
  ['ql_phd_met', 'ql_msc_met'].forEach((q) => insTQual.run('tr_m2', q));
  ['ql_btech'].forEach((q) => insTQual.run('tr_m3', q));

  // Competency Criteria (independent of Recruitment)
  const insComp = db.prepare(`
    INSERT OR IGNORE INTO competency_criteria (id, target_role, title, skills_logic, skills_json, qualifications_logic, qualifications_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insComp.run(
    'cc_creator_std',
    'COURSE_CREATOR',
    'National Course Creator Baseline',
    'AND',
    JSON.stringify(['Curriculum Design', 'Numerical Weather Prediction']),
    'AND',
    JSON.stringify(['PhD Atmospheric Science']),
    daysAgo(20)
  );
  insComp.run(
    'cc_mentor_std',
    'COURSE_MENTOR',
    'Operational Course Mentor Baseline',
    'OR',
    JSON.stringify(['Synoptic Analysis', 'Satellite Remote Sensing']),
    'OR',
    JSON.stringify(['MSc Meteorology', 'PhD Atmospheric Science']),
    daysAgo(18)
  );

  // Recruitment Requirement (separate workflow)
  db.prepare(`
    INSERT OR IGNORE INTO recruitment_requirements (id, course_id, title, roles_needed, skills_logic, skills_json, qualifications_logic, qualifications_json, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?)
  `).run(
    'req_monsoon_2026',
    'crs_imd_204',
    'INSAT-3DR Monsoon Lab Mentor Opening',
    JSON.stringify(['COURSE_MENTOR']),
    'AND',
    JSON.stringify(['Satellite Remote Sensing']),
    'OR',
    JSON.stringify(['MSc Meteorology', 'PhD Atmospheric Science']),
    daysAgo(7)
  );

  // Trainer Libraries (one per trainer)
  const insLib = db.prepare(`INSERT OR IGNORE INTO trainer_libraries (id, trainer_id) VALUES (?, ?)`);
  insLib.run('lib_c1', 'usr_creator_1');
  insLib.run('lib_c2', 'usr_creator_2');
  insLib.run('lib_m1', 'usr_mentor_1');
  insLib.run('lib_m2', 'usr_mentor_2');
  insLib.run('lib_m3', 'usr_mentor_3');

  const insLibItem = db.prepare(`
    INSERT OR IGNORE INTO trainer_library_items (id, library_id, section, title, description, resource_url, uploaded_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insLibItem.run('li_1', 'lib_m1', 'PUBLICATIONS', 'Surface Pressure Gradient Verification Over Western Ghats', 'Peer-reviewed study comparing manual isobar analysis with high-resolution gridded data.', 'https://mausamjournal.imd.gov.in/', daysAgo(28), daysAgo(20));
  insLibItem.run('li_2', 'lib_m1', 'PRESENTATIONS', 'Station Model Plotting Workshop Deck', 'Step-by-step slide briefing covering WMO SYNOP code interpretation.', 'https://mausam.imd.gov.in/', daysAgo(22), daysAgo(15));
  insLibItem.run('li_3', 'lib_m1', 'STUDY_MATERIALS', 'Isobar Spacing Quick Reference Sheet', 'Pocket reference for geostrophic wind estimation across pressure contours.', 'https://mausam.imd.gov.in/', daysAgo(19), daysAgo(12));
  insLibItem.run('li_4', 'lib_m2', 'RESEARCH_PAPERS', 'INSAT-3DR Thermal IR Brightness Temperature Thresholds', 'Empirical threshold analysis for deep convective cloud detection over the Bay of Bengal.', 'https://mausamjournal.imd.gov.in/', daysAgo(25), daysAgo(18));
  insLibItem.run('li_5', 'lib_m2', 'PROJECTS', 'Automated Cyclone Eye Tracking Prototype', 'Open research archive tracking cyclonic vorticity centers from 30-minute satellite frames.', 'https://rsmcnewdelhi.imd.gov.in/', daysAgo(14), daysAgo(10));
  insLibItem.run('li_6', 'lib_c1', 'PUBLICATIONS', 'Foundations of Synoptic Forecasting Training', 'Institutional monograph outlining competency gates for district weather desks.', 'https://mausam.imd.gov.in/', daysAgo(35), daysAgo(30));

  // Courses (2 published IMD courses + 1 archived)
  const insCourse = db.prepare(`
    INSERT OR IGNORE INTO courses (id, code, title, description, category, difficulty, objectives, prerequisites, banner_url, status, certificate_mode, gate_passing_percent, avg_cohort_band_pp, high_score_top_percent, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insCourse.run(
    'crs_imd_101',
    'IMD-101',
    'Synoptic Meteorology & Weather Analysis',
    'A foundational operational training programme covering surface observation decoding, isobaric chart plotting, pressure gradient dynamics, and district-level weather briefings modeled on India Meteorological Department workflows.',
    'Synoptic Meteorology',
    'Foundational',
    'Decode WMO SYNOP station reports; Construct accurate mean sea-level pressure isobar charts; Identify frontal troughs, ridges, and low-pressure systems over the Indian subcontinent.',
    'Basic undergraduate physics, familiarity with atmospheric pressure units (hPa), and introductory map reading.',
    '/src/assets/images/course_synoptic_weather_1798133612725.jpg',
    'PUBLISHED',
    'AUTO',
    60,
    5,
    1,
    daysAgo(40),
    daysAgo(2)
  );
  insCourse.run(
    'crs_imd_204',
    'IMD-204',
    'Satellite Meteorology & Monsoon Forecasting',
    'Intermediate curriculum examining geostationary weather satellite imagery (visible, infrared, water vapour channels), monsoon onset indicators, and early-warning cyclone structure classification.',
    'Remote Sensing',
    'Intermediate',
    'Interpret visible vs thermal IR cloud signatures; Differentiate convective anvil clouds from low stratus decks; Track Bay of Bengal monsoon depression propagation.',
    'Completion of IMD-101 or equivalent synoptic weather observation experience.',
    '/src/assets/images/course_satellite_meteorology_1798133614836.jpg',
    'PUBLISHED',
    'EXTERNAL_UPLOAD',
    65,
    5,
    1,
    daysAgo(35),
    daysAgo(3)
  );
  insCourse.run(
    'crs_imd_099',
    'IMD-099',
    'Legacy Monsoon Station Archiving',
    'Archived reference cohort covering paper-ledger climatology digitization standards. Closed to new enrollments; existing trainees retain read access per retention policy.',
    'Climatology',
    'Foundational',
    'Preserve historical rainfall registers; Validate station metadata continuity.',
    'None',
    '/src/assets/images/course_disaster_forecasting_1798133615177.jpg',
    'ARCHIVED',
    'AUTO',
    60,
    5,
    1,
    daysAgo(120),
    daysAgo(10)
  );

  // Course Assignments
  const insCA = db.prepare(`INSERT OR IGNORE INTO course_creator_assignments (id, course_id, creator_id, assigned_at) VALUES (?, ?, ?, ?)`);
  insCA.run('ca_1', 'crs_imd_101', 'usr_creator_1', daysAgo(40));
  insCA.run('ca_2', 'crs_imd_204', 'usr_creator_2', daysAgo(35));
  insCA.run('ca_3', 'crs_imd_099', 'usr_creator_1', daysAgo(120));

  const insMA = db.prepare(`INSERT OR IGNORE INTO course_mentor_assignments (id, course_id, mentor_id, assigned_at) VALUES (?, ?, ?, ?)`);
  insMA.run('ma_1', 'crs_imd_101', 'usr_mentor_1', daysAgo(38));
  insMA.run('ma_2', 'crs_imd_204', 'usr_mentor_2', daysAgo(33));
  insMA.run('ma_3', 'crs_imd_099', 'usr_mentor_1', daysAgo(118));

  // Enrollments
  const insEnr = db.prepare(`INSERT OR IGNORE INTO enrollments (id, course_id, trainee_id, enrolled_at) VALUES (?, ?, ?, ?)`);
  ['usr_trainee_1', 'usr_trainee_2', 'usr_trainee_3', 'usr_trainee_4', 'usr_trainee_5', 'usr_trainee_6'].forEach((t, i) => {
    insEnr.run(`enr_101_${i}`, 'crs_imd_101', t, daysAgo(28 - i));
  });
  insEnr.run('enr_204_2', 'crs_imd_204', 'usr_trainee_2', daysAgo(20));
  insEnr.run('enr_099_1', 'crs_imd_099', 'usr_trainee_1', daysAgo(90));

  // Modules for IMD-101 (2 Published + 1 DRAFT to demonstrate explicit publish workflow!)
  const insMod = db.prepare(`
    INSERT OR IGNORE INTO modules (id, course_id, title, description, objectives, order_index, status, gate_test_id, published_at, created_by_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insMod.run(
    'mod_101_1', 'crs_imd_101',
    'Surface Observation & SYNOP Decoding',
    'Learn how ground weather stations encode temperature, dew point, pressure tendency, wind barbs, and cloud oktas into standardized SYNOP bulletins.',
    'Parse 5-digit synoptic code groups; Verify MSL pressure reduction; Read standard wind barbs in knots.',
    1, 'PUBLISHED', 'tst_101_1', daysAgo(36), 'usr_mentor_1', daysAgo(36), daysAgo(36)
  );
  insMod.run(
    'mod_101_2', 'crs_imd_101',
    'Isobar Analysis & Pressure Systems',
    'Construct smooth mean sea-level isobars at 2 hPa intervals and diagnose monsoon troughs, heat lows, and coastal convergence zones.',
    'Draw non-intersecting closed isobars; Compute pressure gradient magnitude; Estimate geostrophic wind direction.',
    2, 'PUBLISHED', 'tst_101_2', daysAgo(30), 'usr_mentor_1', daysAgo(30), daysAgo(30)
  );
  insMod.run(
    'mod_101_3', 'crs_imd_101',
    'Upper-Air Soundings & Skew-T (Draft)',
    'Draft module awaiting mentor review and explicit publication before trainees can view it.',
    'Interpret radiosonde profiles; Identify lifting condensation level.',
    3, 'DRAFT', null, null, 'usr_mentor_1', daysAgo(3), daysAgo(3)
  );

  // Module for IMD-204
  insMod.run(
    'mod_204_1', 'crs_imd_204',
    'Geostationary Imagery & Spectral Channels',
    'Compare visible reflectance, water vapour absorption, and thermal infrared channels captured by INSAT-3DR.',
    'Distinguish high cirrus from low stratus; Interpret brightness temperature scales.',
    1, 'PUBLISHED', 'tst_204_1', daysAgo(29), 'usr_mentor_2', daysAgo(29), daysAgo(29)
  );

  // Videos
  const insVid = db.prepare(`
    INSERT OR IGNORE INTO videos (id, module_id, title, description, url, duration_min, is_required, version, is_removed, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, ?)
  `);
  insVid.run('vid_101_1a', 'mod_101_1', 'Reading the WMO Station Model', 'Visual walkthrough of temperature, dew point, wind staff, and present weather symbols.', 'https://mausam.imd.gov.in/', 14, 1, daysAgo(35));
  insVid.run('vid_101_1b', 'mod_101_1', 'Barometric Tendency & Pressure Codes', 'Decoding 3-hour pressure trend characteristics in operational bulletins.', 'https://mausam.imd.gov.in/', 11, 1, daysAgo(34));
  insVid.run('vid_101_2a', 'mod_101_2', 'Drawing Clean 2-hPa Isobars', 'Common smoothing errors and coastal gradient checks.', 'https://mausam.imd.gov.in/', 16, 1, daysAgo(29));
  insVid.run('vid_204_1a', 'mod_204_1', 'INSAT-3DR Channel Comparison', 'Side-by-side visible, IR1, and water vapour frame walkthrough.', 'https://satellite.imd.gov.in/', 18, 1, daysAgo(28));

  // Study Materials
  const insMat = db.prepare(`
    INSERT OR IGNORE INTO study_materials (id, module_id, title, description, content_text, file_url, version, is_removed, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, 0, ?)
  `);
  insMat.run(
    'mat_101_1', 'mod_101_1',
    'Field Notes: SYNOP Code Reference Guide',
    'Core decoding notes cached for offline field access.',
    'A standard SYNOP surface message begins with station index (IIiii), wind direction and speed (Nddff), air temperature (1snTTT), dew point (2snTdTdTd), station pressure (3P0P0P0P0), and mean sea-level pressure (4PPPP). In IMD practice, pressures above 1000 hPa drop the leading 10 (e.g., 0124 means 1012.4 hPa), while 9940 represents 994.0 hPa. Wind speed is plotted with barbs: a half-barb equals 5 knots, a full barb equals 10 knots, and a pennant equals 50 knots.',
    null, daysAgo(35)
  );
  insMat.run(
    'mat_101_2', 'mod_101_2',
    'Isobaric Contouring & Gradient Notes',
    'Guidelines on spacing, troughs, and geostrophic balance.',
    'Isobars connect points of equal mean sea-level pressure reduced to 0 m elevation. Standard IMD synoptic surface charts use 2 hPa intervals (e.g., 1000, 1002, 1004 hPa). Tightly packed isobars indicate a steep pressure gradient force and stronger winds. In the Northern Hemisphere, Coriolis deflection turns geostrophic flow parallel to isobars with lower pressure to the left of the wind vector. Always close contours around highs and lows or terminate them smoothly at chart boundaries.',
    null, daysAgo(29)
  );
  insMat.run(
    'mat_204_1', 'mod_204_1',
    'INSAT-3DR Channel Characteristics Sheet',
    'Wavelengths and interpretation summary for visible, IR, and WV bands.',
    'Visible channel (0.55–0.75 μm) detects reflected sunlight and is unavailable at night; thick cumulonimbus and stratus both appear bright. Thermal Infrared IR1 (10.3–11.3 μm) measures emitted terrestrial radiation continuously day and night; cold cloud tops (below -60°C) indicate deep convective towers. Water Vapour channel (6.5–7.1 μm) maps mid-to-upper tropospheric moisture and highlights dry air intrusions prior to cyclogenesis.',
    null, daysAgo(28)
  );

  // Exercises
  const insEx = db.prepare(`
    INSERT OR IGNORE INTO exercises (id, module_id, title, description, deadline_enabled, deadline_at, current_version, is_removed, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, 0, ?)
  `);
  insEx.run('ex_101_1', 'mod_101_1', 'Practice Check: Station Symbols & Wind Barbs', 'One-attempt self-check with immediate feedback. Completing all questions marks the exercise done.', 1, daysAhead(7), daysAgo(34));
  insEx.run('ex_101_2', 'mod_101_2', 'Practice Check: Pressure Gradient Basics', 'One-attempt formative MCQ exercise.', 0, null, daysAgo(28));

  // Tests (Gate assessments!)
  const insTest = db.prepare(`
    INSERT OR IGNORE INTO tests (id, module_id, title, description, total_marks, time_limit_min, is_gate, deadline_enabled, deadline_at, current_version, is_removed, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?)
  `);
  insTest.run('tst_101_1', 'mod_101_1', 'Module 1 Gate Assessment: SYNOP Mastery', 'Timed MCQ gate assessment. Score at or above the Creator passing criteria to complete Module 1.', 40, 12, 1, 1, daysAhead(10), daysAgo(34));
  insTest.run('tst_101_2', 'mod_101_2', 'Module 2 Gate Assessment: Isobar Analysis', 'Timed MCQ gate assessment covering pressure systems and geostrophic wind.', 40, 15, 1, 1, daysAhead(14), daysAgo(28));
  insTest.run('tst_204_1', 'mod_204_1', 'Module 1 Gate Assessment: Spectral Interpretation', 'Timed MCQ gate assessment on INSAT-3DR channel diagnostics.', 30, 10, 1, 1, daysAhead(18), daysAgo(26));

  // Assessment Versions & Questions
  const insAV = db.prepare(`
    INSERT OR IGNORE INTO assessment_versions (id, parent_type, parent_id, version_number, total_marks, time_limit_min, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insQ = db.prepare(`
    INSERT OR IGNORE INTO questions (id, assessment_version_id, prompt, options_json, correct_option_index, marks, explanation, order_index)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Exercise 1 questions
  insAV.run('av_ex_101_1_v1', 'EXERCISE', 'ex_101_1', 1, 20, null, daysAgo(34));
  insQ.run('q_ex1_1', 'av_ex_101_1_v1', 'On a standard WMO station plot, what wind speed is represented by one full barb and one half barb?', JSON.stringify(['10 knots', '15 knots', '20 knots', '55 knots']), 1, 10, 'One full barb = 10 kt and one half barb = 5 kt, totaling 15 knots.', 0);
  insQ.run('q_ex1_2', 'av_ex_101_1_v1', 'What does the coded MSL pressure value "0124" represent in a SYNOP bulletin?', JSON.stringify(['901.2 hPa', '1001.2 hPa', '1012.4 hPa', '1024.0 hPa']), 2, 10, 'Values beginning with 0–4 prepend 10 and include one decimal place: 1012.4 hPa.', 1);

  // Exercise 2 questions
  insAV.run('av_ex_101_2_v1', 'EXERCISE', 'ex_101_2', 1, 20, null, daysAgo(28));
  insQ.run('q_ex2_1', 'av_ex_101_2_v1', 'What contour interval is standard for IMD synoptic surface pressure charts?', JSON.stringify(['1 hPa', '2 hPa', '5 hPa', '10 hPa']), 1, 10, 'IMD surface synoptic charts plot isobars at 2 hPa intervals.', 0);
  insQ.run('q_ex2_2', 'av_ex_101_2_v1', 'Closely spaced isobars on a weather chart indicate:', JSON.stringify(['Calm air and fog', 'Weak pressure gradient', 'Steep pressure gradient and stronger winds', 'High relative humidity only']), 2, 10, 'Tighter isobar spacing corresponds to a stronger pressure gradient force.', 1);

  // Test 1 questions (4 questions, 10 marks each = 40 marks)
  insAV.run('av_tst_101_1_v1', 'TEST', 'tst_101_1', 1, 40, 12, daysAgo(34));
  insQ.run('q_t1_1', 'av_tst_101_1_v1', 'A SYNOP pressure group reading "9940" corresponds to which Mean Sea Level pressure?', JSON.stringify(['994.0 hPa', '1099.4 hPa', '999.4 hPa', '99.4 hPa']), 0, 10, 'Pressures coded starting with 9 prepend 9: 994.0 hPa.', 0);
  insQ.run('q_t1_2', 'av_tst_101_1_v1', 'Which unit is used to plot cloud cover (N) inside the station circle?', JSON.stringify(['Deciles', 'Percentages', 'Oktas (eighths)', 'Beaufort scale']), 2, 10, 'Cloud cover is recorded in oktas from 0 (clear) to 8 (overcast).', 1);
  insQ.run('q_t1_3', 'av_tst_101_1_v1', 'A single pennant (filled triangle) on a wind staff denotes what speed?', JSON.stringify(['25 knots', '35 knots', '50 knots', '75 knots']), 2, 10, 'A pennant represents 50 knots.', 2);
  insQ.run('q_t1_4', 'av_tst_101_1_v1', 'Why must station pressure be reduced to Mean Sea Level before drawing isobars?', JSON.stringify(['To remove diurnal temperature shifts', 'To eliminate elevation bias between stations', 'To adjust for latitude', 'To calibrate humidity sensors']), 1, 10, 'Reducing pressure to 0 m allows fair horizontal pressure comparisons across terrain.', 3);

  // Test 2 questions (4 questions, 10 marks each = 40 marks)
  insAV.run('av_tst_101_2_v1', 'TEST', 'tst_101_2', 1, 40, 15, daysAgo(28));
  insQ.run('q_t2_1', 'av_tst_101_2_v1', 'In the Northern Hemisphere, geostrophic wind blows parallel to isobars with:', JSON.stringify(['High pressure to the left', 'Low pressure to the left', 'Low pressure directly ahead', 'No Coriolis deflection']), 1, 10, 'Buys Ballot’s Law: stand with your back to the wind in the Northern Hemisphere and low pressure lies to your left.', 0);
  insQ.run('q_t2_2', 'av_tst_101_2_v1', 'Which synoptic feature is characterized by elongated low pressure and wind shear during the Indian summer monsoon?', JSON.stringify(['Subtropical ridge', 'Monsoon trough', 'Thermal inversion', 'Katabatic dome']), 1, 10, 'The monsoon trough runs across northern India and drives active rainfall spells.', 1);
  insQ.run('q_t2_3', 'av_tst_101_2_v1', 'Can two distinct sea-level isobars ever cross each other on a valid chart?', JSON.stringify(['Yes, during cyclones', 'Yes, across mountains', 'No, a point cannot have two pressures simultaneously', 'Only at 1000 hPa']), 2, 10, 'Pressure is a single-valued scalar field, so isobars never intersect.', 2);
  insQ.run('q_t2_4', 'av_tst_101_2_v1', 'Friction near the Earth’s surface causes real wind to cross isobars:', JSON.stringify(['Toward higher pressure', 'Toward lower pressure', 'Perpendicular toward the equator', 'Strictly upward']), 1, 10, 'Surface friction slows wind speed, reducing Coriolis force so pressure gradient pushes air inward toward low pressure.', 3);

  // Test 204-1 questions
  insAV.run('av_tst_204_1_v1', 'TEST', 'tst_204_1', 1, 30, 10, daysAgo(26));
  insQ.run('q_t204_1', 'av_tst_204_1_v1', 'Which satellite channel remains usable for cloud-top detection at midnight?', JSON.stringify(['Visible (0.65 μm)', 'Thermal Infrared IR1 (10.8 μm)', 'Green optical band', 'Near-UV reflectance']), 1, 10, 'Thermal IR measures emitted heat radiation independent of sunlight.', 0);
  insQ.run('q_t204_2', 'av_tst_204_1_v1', 'Very cold cloud-top brightness temperatures (< -60°C) in IR imagery typically indicate:', JSON.stringify(['Shallow coastal fog', 'Warm sea surface', 'Deep convective cumulonimbus towers', 'Clear dry subsidence']), 2, 10, 'High-altitude convective tops reach cold upper-tropospheric layers.', 1);
  insQ.run('q_t204_3', 'av_tst_204_1_v1', 'Which channel best highlights mid-tropospheric dry air intrusions before cyclogenesis?', JSON.stringify(['Water Vapour (6.8 μm)', 'Visible albedo', 'Snow/Ice ratio', 'Surface wind scatter']), 0, 10, 'The 6.8 μm water vapour absorption band reveals upper-level moisture patterns.', 2);

  // Seed 6 realistic cohort attempts for tst_101_1 to power genuine Recharts per-question analytics!
  const cohortSeeds: Array<{
    userId: string;
    attemptId: string;
    selections: Array<[string, number, number, boolean]>; // [qId, optIdx, timeSec, isCorrect]
    daysAgoSub: number;
  }> = [
    { userId: 'usr_trainee_1', attemptId: 'att_t1_u1', selections: [['q_t1_1', 0, 28, true], ['q_t1_2', 2, 22, true], ['q_t1_3', 2, 19, true], ['q_t1_4', 1, 41, true]], daysAgoSub: 18 }, // 100% (High-Score!)
    { userId: 'usr_trainee_2', attemptId: 'att_t1_u2', selections: [['q_t1_1', 0, 44, true], ['q_t1_2', 2, 39, true], ['q_t1_3', 0, 52, false], ['q_t1_4', 1, 61, true]], daysAgoSub: 16 }, // 75% (Average)
    { userId: 'usr_trainee_3', attemptId: 'att_t1_u3', selections: [['q_t1_1', 0, 35, true], ['q_t1_2', 2, 31, true], ['q_t1_3', 2, 27, true], ['q_t1_4', 0, 49, false]], daysAgoSub: 15 }, // 75% (Average)
    { userId: 'usr_trainee_4', attemptId: 'att_t1_u4', selections: [['q_t1_1', 1, 58, false], ['q_t1_2', 2, 46, true], ['q_t1_3', 2, 38, true], ['q_t1_4', 0, 64, false]], daysAgoSub: 12 }, // 50%
    { userId: 'usr_trainee_5', attemptId: 'att_t1_u5', selections: [['q_t1_1', 0, 26, true], ['q_t1_2', 2, 24, true], ['q_t1_3', 2, 21, true], ['q_t1_4', 1, 37, true]], daysAgoSub: 10 }, // 100% (Tie High-Score!)
    { userId: 'usr_trainee_6', attemptId: 'att_t1_u6', selections: [['q_t1_1', 0, 48, true], ['q_t1_2', 0, 55, false], ['q_t1_3', 2, 42, true], ['q_t1_4', 1, 59, true]], daysAgoSub: 9 },  // 75% (Average)
  ];

  const insAtt = db.prepare(`INSERT OR IGNORE INTO attempts (id, attempt_token, user_id, course_id, module_id, parent_type, parent_id, assessment_version_id, started_at, expires_at, status) VALUES (?, ?, ?, ?, ?, 'TEST', 'tst_101_1', 'av_tst_101_1_v1', ?, ?, 'SUBMITTED')`);
  const insAns = db.prepare(`INSERT OR IGNORE INTO answers (id, attempt_id, question_id, selected_option_index, time_spent_sec, is_correct) VALUES (?, ?, ?, ?, ?, ?)`);
  const insSub = db.prepare(`INSERT OR IGNORE INTO submissions (id, attempt_id, user_id, assessment_version_id, score_marks, total_marks, score_percent, is_late, passed, submitted_at) VALUES (?, ?, ?, 'av_tst_101_1_v1', ?, 40, ?, 0, ?, ?)`);

  for (const c of cohortSeeds) {
    insAtt.run(c.attemptId, `tok_${c.attemptId}`, c.userId, 'crs_imd_101', 'mod_101_1', daysAgo(c.daysAgoSub), daysAgo(c.daysAgoSub));
    let marks = 0;
    c.selections.forEach(([qId, optIdx, sec, ok], i) => {
      if (ok) marks += 10;
      insAns.run(`ans_${c.attemptId}_${i}`, c.attemptId, qId, optIdx, sec, ok ? 1 : 0);
    });
    const pct = (marks / 40) * 100;
    insSub.run(`sub_${c.attemptId}`, c.attemptId, c.userId, marks, pct, pct >= 60 ? 1 : 0, daysAgo(c.daysAgoSub));
  }

  // Mark Ananya Verma's completed items & verified certificate for IMD-101 Module 1 + full IMD-101 completion demo on Rohan? Let's mark Ananya as having completed Module 1 & Module 2 & verified certificate on IMD-099 archived course so IMD-101 Module 2 stays fresh for testing!
  const insProg = db.prepare(`INSERT OR IGNORE INTO progress (id, user_id, course_id, module_id, item_type, item_id, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  insProg.run('pr_1', 'usr_trainee_1', 'crs_imd_101', 'mod_101_1', 'VIDEO', 'vid_101_1a', daysAgo(19));
  insProg.run('pr_2', 'usr_trainee_1', 'crs_imd_101', 'mod_101_1', 'VIDEO', 'vid_101_1b', daysAgo(19));
  insProg.run('pr_3', 'usr_trainee_1', 'crs_imd_101', 'mod_101_1', 'TEST', 'tst_101_1', daysAgo(18));

  db.prepare(`INSERT OR IGNORE INTO completion_records (id, user_id, course_id, module_id, completed_at) VALUES (?, ?, ?, ?, ?)`).run('cr_1', 'usr_trainee_1', 'crs_imd_101', 'mod_101_1', daysAgo(18));
  db.prepare(`INSERT OR IGNORE INTO completion_records (id, user_id, course_id, module_id, completed_at) VALUES (?, ?, ?, NULL, ?)`).run('cr_2', 'usr_trainee_1', 'crs_imd_099', daysAgo(50));

  // 1 Verified Certificate (with deterministic public verification hash)
  const sampleHash = 'CC2026A7F49E12B8D301C58E4409F1AB';
  db.prepare(`
    INSERT OR IGNORE INTO certificates (id, certificate_hash, user_id, course_id, mode_issued, status, issued_by_id, issued_at, updated_at)
    VALUES (?, ?, ?, ?, 'AUTO', 'VALID', 'usr_creator_1', ?, ?)
  `).run('cert_1', sampleHash, 'usr_trainee_1', 'crs_imd_099', daysAgo(50), daysAgo(50));

  // Simulations (1 JSON-driven interactive template + 1 allowlisted HTTPS iframe)
  const insSim = db.prepare(`
    INSERT OR IGNORE INTO simulations (id, course_id, module_id, title, description, kind, iframe_url, config_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insSim.run(
    'sim_101_pressure',
    'crs_imd_101',
    'mod_101_2',
    'Interactive Pressure Gradient & Geostrophic Wind Explorer',
    'Explore how horizontal pressure difference (ΔP), isobar spacing (Δx), and latitude affect geostrophic wind speed. Does not affect formal module completion.',
    'JSON_TEMPLATE',
    null,
    JSON.stringify({
      templateType: 'GEOSTROPHIC_WIND',
      parameters: [
        { key: 'deltaP', label: 'Pressure Difference (ΔP)', unit: 'hPa', min: 1, max: 20, step: 0.5, defaultValue: 4 },
        { key: 'distanceKm', label: 'Isobar Spacing (Δx)', unit: 'km', min: 50, max: 800, step: 25, defaultValue: 250 },
        { key: 'latitude', label: 'Station Latitude', unit: '°N', min: 8, max: 37, step: 1, defaultValue: 20 },
      ],
    }),
    daysAgo(25)
  );
  insSim.run(
    'sim_101_earth',
    'crs_imd_101',
    'mod_101_2',
    'Global Synoptic Wind Streamlines (External Embed)',
    'Live allowlisted HTTPS visualization embedded inside a restricted sandbox iframe.',
    'IFRAME',
    'https://earth.nullschool.net/#current/wind/surface/level/orthographic=78.96,20.59,950',
    null,
    daysAgo(24)
  );
  insSim.run(
    'sim_204_monsoon',
    'crs_imd_204',
    'mod_204_1',
    'Rainfall Anomaly & Long Period Average (LPA) Simulator',
    'Adjust seasonal observed rainfall across Indian meteorological subdivisions to classify Normal, Excess, or Deficient monsoon spells. Excluded from formal progress.',
    'JSON_TEMPLATE',
    null,
    JSON.stringify({
      templateType: 'MONSOON_ANOMALY',
      parameters: [
        { key: 'lpaMm', label: 'Long Period Average (LPA)', unit: 'mm', min: 400, max: 1600, step: 20, defaultValue: 880 },
        { key: 'observedMm', label: 'Observed Seasonal Rainfall', unit: 'mm', min: 200, max: 2000, step: 10, defaultValue: 910 },
      ],
    }),
    daysAgo(20)
  );

  // Optional Materials (distinct from required curriculum)
  const insOpt = db.prepare(`
    INSERT OR IGNORE INTO optional_materials (id, course_id, module_id, title, description, resource_url, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insOpt.run('opt_101_1', 'crs_imd_101', 'mod_101_1', 'Optional Reading: History of Indian Weather Observatories', 'Supplemental historical background on the 1875 establishment of national observation desks.', 'https://mausam.imd.gov.in/', 'Optional enrichment material — does not count toward module completion.', daysAgo(27));
  insOpt.run('opt_204_1', 'crs_imd_204', 'mod_204_1', 'Optional Case Study: Bay of Bengal Rapid Intensification', 'Archived satellite frame sequence for independent study.', 'https://rsmcnewdelhi.imd.gov.in/', 'Not required for formal certification.', daysAgo(21));

  // Pending Content Modification Proposal (Mentor -> Creator approval workflow)
  db.prepare(`
    INSERT OR IGNORE INTO content_modification_proposals (id, course_id, module_id, mentor_id, content_type, content_id, action, proposed_json, reason, status, created_at)
    VALUES (?, ?, ?, ?, 'STUDY_MATERIAL', 'mat_101_1', 'REPLACE', ?, ?, 'PENDING', ?)
  `).run(
    'prop_101_1',
    'crs_imd_101',
    'mod_101_1',
    'usr_mentor_1',
    JSON.stringify({
      title: 'Field Notes: SYNOP Code Reference Guide (Revised)',
      description: 'Updated notes clarifying 99xx pressure reduction examples for coastal stations.',
      contentText: 'A standard SYNOP surface message begins with station index (IIiii), wind direction and speed (Nddff), air temperature (1snTTT), dew point (2snTdTdTd), station pressure (3P0P0P0P0), and mean sea-level pressure (4PPPP). Example added: 9940 decodes to 994.0 hPa (low-pressure depression), whereas 0124 decodes to 1012.4 hPa. Wind speed barbs: half = 5 kt, full = 10 kt, pennant = 50 kt.',
    }),
    'Clarifying coastal depression decoding after trainee feedback.',
    daysAgo(2)
  );

  // Meetings & Announcements (with visibility rules!)
  const insMtg = db.prepare(`INSERT OR IGNORE INTO meetings (id, course_id, host_id, title, meeting_type, scheduled_at, link_url, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  insMtg.run('mtg_1', 'crs_imd_101', 'usr_mentor_1', 'Weekly Isobar Plotting Doubt Session', 'DOUBT_SESSION', daysAhead(2), 'https://meet.jit.si/capacity-connect-imd101', 'Bring your coastal station plotting sheet from Module 2.');
  insMtg.run('mtg_2', 'crs_imd_101', 'usr_mentor_1', 'Individual Review: Surface Code Practice', 'INDIVIDUAL', daysAhead(4), 'https://meet.jit.si/capacity-connect-1on1', '15-minute slot for reviewing SYNOP error logs.');
  insMtg.run('mtg_3', 'crs_imd_204', 'usr_mentor_2', 'Group Briefing: Monsoon Onset Signals', 'GROUP', daysAhead(3), 'https://meet.jit.si/capacity-connect-imd204', 'Walkthrough of INSAT-3DR outgoing longwave radiation anomaly.');

  const insAnn = db.prepare(`INSERT OR IGNORE INTO announcements (id, course_id, author_id, title, body, visibility, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  insAnn.run('ann_1', 'crs_imd_101', 'usr_creator_1', 'Welcome to Synoptic Meteorology Batch 2026', 'All required videos and Module 1–2 gate assessments are live. Check the interactive geostrophic wind simulator for optional practice.', 'EVERYONE', daysAgo(14));
  insAnn.run('ann_2', 'crs_imd_101', 'usr_mentor_1', 'Mentor Coordination: Module 3 Draft Notes', 'Please review the Upper-Air Skew-T draft module sequencing before Friday so we can finalize the publication date.', 'MENTORS_ONLY', daysAgo(3));
  insAnn.run('ann_3', 'crs_imd_204', 'usr_creator_2', 'Certificate Mode: External Institutional Issue', 'Certificates for IMD-204 are issued in EXTERNAL_UPLOAD mode by the course faculty upon completing all module gates.', 'EVERYONE', daysAgo(12));

  // Opportunities (4 opportunities across all 3 categories)
  const insOpp = db.prepare(`
    INSERT OR IGNORE INTO opportunities (id, title, description, category, organization, deadline_at, link_url, is_archived, created_by_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
  `);
  insOpp.run('opp_1', 'National Monsoon Prediction Challenge 2026', 'Submit ensemble rainfall forecast verification metrics using open gridded datasets. Open to trainees and early-career researchers.', 'CONTESTS', 'Indian Meteorological Society', daysAhead(30), 'https://mausam.imd.gov.in/', 'usr_curator_1', daysAgo(15), daysAgo(15));
  insOpp.run('opp_2', 'Scientific Assistant (Meteorology) Qualifying Exam Notice', 'Preparatory guidance and official syllabus registration window for national meteorological service recruitment.', 'EXAMINATIONS', 'National Weather Board', daysAhead(45), 'https://ssc.gov.in/', 'usr_curator_1', daysAgo(12), daysAgo(12));
  insOpp.run('opp_3', 'Young Climate Fellow Scholarship', 'Annual fellowship stipend supporting rural hydro-meteorological observers pursuing applied atmospheric diplomas.', 'SCHOLARSHIPS', 'National Climate Fellowship Programme', daysAhead(22), 'https://mausamjournal.imd.gov.in/', 'usr_curator_2', daysAgo(10), daysAgo(8));
  insOpp.run('opp_4', 'Satellite Cloud Classification Hackathon', 'Interpret historical INSAT-3D infrared frames to tag convective clusters with minimal latency.', 'CONTESTS', 'Space & Atmosphere Consortium', daysAhead(16), 'https://satellite.imd.gov.in/', 'usr_curator_2', daysAgo(6), daysAgo(6));

  // Bookmark for Ananya
  db.prepare(`INSERT OR IGNORE INTO bookmarks (user_id, opportunity_id, created_at) VALUES ('usr_trainee_1', 'opp_3', ?)`).run(daysAgo(5));

  // Issues (2 issues, including 1 overdue SLA!)
  const insIssue = db.prepare(`
    INSERT OR IGNORE INTO issues (id, course_id, content_type, content_id, content_title, category, status, severity, sla_due_at, escalated, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  // Issue 1: Overdue SLA (created 7 days ago, normal SLA 120h = 5 days -> 2 days overdue!)
  insIssue.run('iss_overdue_1', 'crs_imd_101', 'VIDEO', 'vid_101_1b', 'Barometric Tendency & Pressure Codes', 'Audio / Technical Error', 'OPEN', 'LOW', hoursAgo(36), 0, daysAgo(7), daysAgo(6));
  db.prepare(`INSERT OR IGNORE INTO issue_reports (id, issue_id, reporter_id, comment, created_at) VALUES (?, ?, ?, ?, ?)`).run('ir_1', 'iss_overdue_1', 'usr_trainee_1', 'Volume drops sharply during the 3-hour tendency table explanation around minute 6.', daysAgo(7));
  db.prepare(`INSERT OR IGNORE INTO issue_reports (id, issue_id, reporter_id, comment, created_at) VALUES (?, ?, ?, ?, ?)`).run('ir_2', 'iss_overdue_1', 'usr_trainee_2', 'Experienced the same quiet audio segment on mobile speaker.', daysAgo(6));

  // Issue 2: Corrective action taken, waiting for original reporters' Yes/No votes!
  insIssue.run('iss_vote_2', 'crs_imd_101', 'QUESTION', 'q_t1_1', 'SYNOP pressure group reading 9940', 'Misinformation', 'WAITING_FOR_RESPONSES', 'NORMAL', hoursAhead(60), 0, daysAgo(3), daysAgo(1));
  db.prepare(`INSERT OR IGNORE INTO issue_reports (id, issue_id, reporter_id, comment, created_at) VALUES (?, ?, ?, ?, ?)`).run('ir_3', 'iss_vote_2', 'usr_trainee_2', 'Explanation text briefly stated 1099.4 instead of 994.0 hPa in an earlier note.', daysAgo(3));
  db.prepare(`INSERT OR IGNORE INTO corrective_actions (id, issue_id, actor_id, description, created_at) VALUES (?, ?, ?, ?, ?)`).run('ca_iss_2', 'iss_vote_2', 'usr_mentor_1', 'Corrected the explanatory caption to confirm that codes starting with 9 prepend 9 (994.0 hPa).', daysAgo(1));

  // Chatbot Local TF-IDF Knowledge Base (Course Modules, Notes, FAQs, Glossary)
  const insChat = db.prepare(`INSERT OR IGNORE INTO chatbot_source_content (id, course_id, source_type, title, content, tags) VALUES (?, ?, ?, ?, ?, ?)`);
  insChat.run('cb_1', 'crs_imd_101', 'GLOSSARY', 'Isobar', 'A contour line drawn on a synoptic weather map connecting geographic locations that share identical mean sea-level atmospheric pressure at a given observation time.', 'isobar pressure contour chart hpa');
  insChat.run('cb_2', 'crs_imd_101', 'GLOSSARY', 'Okta', 'Unit used in meteorology to measure total sky cloud cover in eighths. 0 oktas means completely clear sky; 8 oktas means completely overcast.', 'okta cloud cover synop station');
  insChat.run('cb_3', 'crs_imd_101', 'GLOSSARY', 'Geostrophic Wind', 'Theoretical horizontal wind resulting from an exact balance between the Coriolis force and the horizontal pressure gradient force, blowing parallel to straight isobars.', 'geostrophic wind coriolis pressure gradient');
  insChat.run('cb_4', 'crs_imd_101', 'FAQ', 'How do I decode a SYNOP pressure reading?', 'Look at the 4PPPP group. If the first digit is 0, 1, 2, 3, or 4, prepend "10" and add a decimal before the last digit (e.g., 0124 = 1012.4 hPa). If the first digit is 9, prepend "9" (e.g., 9940 = 994.0 hPa).', 'synop pressure decode 4pppp hpa 9940 0124');
  insChat.run('cb_5', 'crs_imd_101', 'FAQ', 'How do I complete a module in Capacity Connect?', 'A module is complete only when (1) every required video in the module has been opened/started, and (2) you pass the designated gate assessment at or above the Course Creator’s passing criteria. Simulations and optional readings do not count toward formal completion.', 'module complete gate video assessment passing');
  insChat.run('cb_6', 'crs_imd_101', 'NOTE', 'Wind Barb Plotting Guide', 'On station models, a half barb indicates 5 knots, a full barb indicates 10 knots, and a filled triangular pennant indicates 50 knots. Barbs point in the direction from which the wind is blowing.', 'wind barb knots pennant half full station');
  insChat.run('cb_7', 'crs_imd_101', 'MODULE', 'Module 2: Isobar Analysis & Pressure Systems', 'Covers drawing smooth 2-hPa isobars without crossings, recognizing monsoon troughs, thermal lows, ridges, and applying Buys Ballot’s Law in the Northern Hemisphere.', 'module 2 isobar monsoon trough ridge buys ballot');
  insChat.run('cb_8', 'crs_imd_204', 'GLOSSARY', 'Brightness Temperature', 'In satellite thermal infrared imagery (IR1 10.8 μm), the equivalent blackbody temperature corresponding to radiation measured from cloud tops or the surface. Lower (colder) temperatures mean taller convective clouds.', 'brightness temperature ir infrared cloud top insat');
  insChat.run('cb_9', 'crs_imd_204', 'FAQ', 'Why is the visible channel blank at night?', 'Visible channels (0.55–0.75 μm) depend on reflected solar radiation, so they cannot detect clouds after sunset. Forecasters switch to Thermal Infrared (IR1) and Water Vapour channels overnight.', 'visible channel night infrared ir1 insat');

  // Notifications
  const insNotif = db.prepare(`INSERT OR IGNORE INTO notifications (id, user_id, title, message, type, link_url, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)`);
  insNotif.run('ntf_1', 'usr_creator_1', 'Pending Proposal: SYNOP Code Reference Guide', 'Prof. Vikram Singh proposed replacing a published study material in IMD-101.', 'APPROVAL_PENDING', '/creator/approvals', daysAgo(2));
  insNotif.run('ntf_2', 'usr_trainee_2', 'Action Taken on Reported Issue', 'Prof. Vikram Singh recorded a corrective action for your report on Q1 (SYNOP 9940). Cast your Yes/No verification vote.', 'ISSUE_ACTION', '/trainee/issues', daysAgo(1));
  insNotif.run('ntf_3', 'usr_trainee_1', 'Verified Certificate Issued', 'Your certificate for IMD-099 (Legacy Monsoon Station Archiving) is available to download and verify.', 'CERTIFICATE', '/trainee/certificates', daysAgo(50));

  // Mark dev_v1 seed complete
  db.prepare(`INSERT OR IGNORE INTO seed_meta (key, applied_at) VALUES ('dev_v1', ?)`).run(new Date().toISOString());
});
console.log('Applied development seed dev_v1.');
}

// =====================================================================
// Additive, idempotent dev_v2 expansion (preserves all existing records!)
// =====================================================================
if (!hasDevV2) {
  withTransaction(() => {
    const insUser = db.prepare(`
      INSERT OR IGNORE INTO users (id, email, password_hash, full_name, role, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 1, ?, ?)
    `);
    const extraUsers = [
      ['usr_admin_2', 'ops.admin@cc.dev', 'Nandini Kulkarni', 'ADMIN'],
      ['usr_creator_3', 'dr.ashok.nair@cc.dev', 'Dr. Ashok Nair', 'COURSE_CREATOR'],
      ['usr_creator_4', 'pooja.menon@cc.dev', 'Pooja Menon', 'COURSE_CREATOR'],
      ['usr_mentor_4', 'dr.rakesh.gupta@cc.dev', 'Dr. Rakesh Gupta', 'COURSE_MENTOR'],
      ['usr_mentor_5', 'smita.deshmukh@cc.dev', 'Smita Deshmukh', 'COURSE_MENTOR'],
      ['usr_mentor_6', 'arvind.kumar@cc.dev', 'Arvind Kumar', 'COURSE_MENTOR'],
      ['usr_curator_3', 'suresh.menon@cc.dev', 'Suresh Menon', 'OPPORTUNITY_CURATOR'],
      ['usr_trainee_7', 'shruti.kulkarni@cc.dev', 'Shruti Kulkarni', 'TRAINEE'],
      ['usr_trainee_8', 'manish.tiwari@cc.dev', 'Manish Tiwari', 'TRAINEE'],
      ['usr_trainee_9', 'divya.sharma@cc.dev', 'Divya Sharma', 'TRAINEE'],
      ['usr_trainee_10', 'karthik.reddy@cc.dev', 'Karthik Reddy', 'TRAINEE'],
    ];
    for (const [id, email, name, role] of extraUsers) {
      insUser.run(id, email, hash, name, role, daysAgo(40), daysAgo(1));
    }

    const insTrainee = db.prepare(`
      INSERT OR IGNORE INTO trainee_profiles (id, user_id, organization, state, bio, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insTrainee.run('tp_7', 'usr_trainee_7', 'Karnataka Rain Desk', 'Karnataka', 'Trainee specializing in district-level rainfall verification.', daysAgo(30));
    insTrainee.run('tp_8', 'usr_trainee_8', 'Uttarakhand Mountain Met Cell', 'Uttarakhand', 'Studies Doppler radar echoes over steep terrain.', daysAgo(28));
    insTrainee.run('tp_9', 'usr_trainee_9', 'Rajasthan Heat Advisory Unit', 'Rajasthan', 'Monitors heatwave thresholds and agro-advisories.', daysAgo(26));
    insTrainee.run('tp_10', 'usr_trainee_10', 'Andhra Coastal Warning Wing', 'Andhra Pradesh', 'Early-career cyclone preparedness analyst.', daysAgo(24));

    // Additional skills & qualifications
    const insSkill = db.prepare(`INSERT OR IGNORE INTO skills (id, name) VALUES (?, ?)`);
    insSkill.run('sk_agromet', 'Agrometeorological Advisory');
    insSkill.run('sk_nowcast', 'Severe Weather Nowcasting');
    insSkill.run('sk_hydro', 'Hydrometeorology');

    const insQual = db.prepare(`INSERT OR IGNORE INTO qualifications (id, name) VALUES (?, ?)`);
    insQual.run('ql_msc_env', 'MSc Environmental Science');

    // Additional Trainer Profiles (meaningful mix of eligible/ineligible, approved/pending!)
    const insTrainer = db.prepare(`
      INSERT OR IGNORE INTO trainer_profiles (id, user_id, designation, department, bio, approval_status, years_exp, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    // Creator 3: APPROVED & ELIGIBLE for National Course Creator Baseline
    insTrainer.run('tr_c3', 'usr_creator_3', 'Lead Radar Scientist', 'Doppler Weather Radar Division', 'Designs severe weather nowcasting curricula across coastal stations.', 'APPROVED', 14, daysAgo(38));
    // Creator 4: APPROVED & INELIGIBLE (missing NWP + PhD) — has populated library!
    insTrainer.run('tr_c4', 'usr_creator_4', 'Assistant Curriculum Officer', 'Public Outreach Cell', 'Supports foundational awareness modules and GIS visualization.', 'APPROVED', 4, daysAgo(25));
    // Mentor 4: APPROVED & ELIGIBLE for Mentor baseline & Monsoon Lab opening
    insTrainer.run('tr_m4', 'usr_mentor_4', 'Senior Forecaster & Mentor', 'Severe Weather Desk', 'Guides trainees through radar reflectivity and satellite composites.', 'APPROVED', 9, daysAgo(32));
    // Mentor 5: PENDING & ELIGIBLE (tests approved-only assignment enforcement!)
    insTrainer.run('tr_m5', 'usr_mentor_5', 'Visiting Faculty (Pending Approval)', 'Agrometeorology Centre', 'Meets technical competency criteria; awaiting Admin approval.', 'PENDING', 7, daysAgo(12));
    // Mentor 6: APPROVED & INELIGIBLE (missing required skills/quals) — has populated library!
    insTrainer.run('tr_m6', 'usr_mentor_6', 'Field Technical Assistant', 'Station Maintenance Unit', 'Maintains automatic weather stations and data loggers.', 'APPROVED', 3, daysAgo(20));

    const insTSkill = db.prepare(`INSERT OR IGNORE INTO trainer_skills (trainer_id, skill_id) VALUES (?, ?)`);
    ['sk_curriculum', 'sk_nwp', 'sk_radar', 'sk_nowcast'].forEach((s) => insTSkill.run('tr_c3', s));
    ['sk_curriculum', 'sk_gis'].forEach((s) => insTSkill.run('tr_c4', s)); // Intentionally ineligible Creator
    ['sk_satellite', 'sk_radar', 'sk_synoptic', 'sk_nowcast'].forEach((s) => insTSkill.run('tr_m4', s));
    ['sk_synoptic', 'sk_satellite', 'sk_agromet'].forEach((s) => insTSkill.run('tr_m5', s));
    ['sk_gis', 'sk_hydro'].forEach((s) => insTSkill.run('tr_m6', s)); // Intentionally ineligible Mentor

    const insTQual = db.prepare(`INSERT OR IGNORE INTO trainer_qualifications (trainer_id, qualification_id) VALUES (?, ?)`);
    ['ql_phd_met', 'ql_imd_cert'].forEach((q) => insTQual.run('tr_c3', q));
    ['ql_msc_env'].forEach((q) => insTQual.run('tr_c4', q)); // Intentionally ineligible Creator
    ['ql_msc_met', 'ql_imd_cert'].forEach((q) => insTQual.run('tr_m4', q));
    ['ql_msc_met', 'ql_net'].forEach((q) => insTQual.run('tr_m5', q));
    ['ql_btech'].forEach((q) => insTQual.run('tr_m6', q)); // Intentionally ineligible Mentor

    // Ensure every trainer has a library
    const insLib = db.prepare(`INSERT OR IGNORE INTO trainer_libraries (id, trainer_id) VALUES (?, ?)`);
    insLib.run('lib_c3', 'usr_creator_3');
    insLib.run('lib_c4', 'usr_creator_4');
    insLib.run('lib_m4', 'usr_mentor_4');
    insLib.run('lib_m5', 'usr_mentor_5');
    insLib.run('lib_m6', 'usr_mentor_6');

    // Populate Trainer Libraries across BOTH eligible AND ineligible Creators & Mentors
    const insLibItem = db.prepare(`
      INSERT OR IGNORE INTO trainer_library_items (id, library_id, section, title, description, resource_url, uploaded_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    // Eligible Creator 2 (previously empty)
    insLibItem.run('li_c2_1', 'lib_c2', 'RESEARCH_PAPERS', 'Water Vapour Band Diagnostics in Pre-Monsoon Storms', 'Empirical evaluation of 6.8 μm dry-slot indicators.', 'https://mausamjournal.imd.gov.in/', daysAgo(21), daysAgo(15));
    // Eligible Creator 3
    insLibItem.run('li_c3_1', 'lib_c3', 'PUBLICATIONS', 'Coastal Doppler Radar Nowcasting Handbook', 'Standard operating procedures for thunderstorm reflectivity interpretation.', 'https://mausam.imd.gov.in/', daysAgo(18), daysAgo(14));
    insLibItem.run('li_c3_2', 'lib_c3', 'RECORDED_LECTURES', 'Velocity Aliasing & Hail Signature Walkthrough', 'Recorded training seminar covering dual-pol radar artifacts.', 'https://mausam.imd.gov.in/', daysAgo(16), daysAgo(11));
    // Ineligible Creator 4 (so Admin can inspect ineligible Creator library!)
    insLibItem.run('li_c4_1', 'lib_c4', 'PRESENTATIONS', 'District Weather Literacy Outreach Deck', 'Introductory presentation crafted for public awareness workshops.', 'https://mausam.imd.gov.in/', daysAgo(19), daysAgo(12));
    insLibItem.run('li_c4_2', 'lib_c4', 'OTHER', 'Open GIS Basemap Layer Inventory', 'Catalog of verified district boundary layers for educational maps.', 'https://bhuvan.nrsc.gov.in/', daysAgo(13), daysAgo(9));
    // Ineligible Mentor 3 (previously empty!)
    insLibItem.run('li_m3_1', 'lib_m3', 'STUDY_MATERIALS', 'Automatic Weather Station Maintenance Checklist', 'Field guide for rain-gauge calibration and solar logger checks.', 'https://mausam.imd.gov.in/', daysAgo(11), daysAgo(8));
    insLibItem.run('li_m3_2', 'lib_m3', 'PROJECTS', 'Campus Micro-Climate Logger Deployment', '', 'https://mausam.imd.gov.in/', daysAgo(7), daysAgo(5));
    // Eligible Mentor 4
    insLibItem.run('li_m4_1', 'lib_m4', 'RECORDED_LECTURES', 'Mesoscale Convective System Tracking Lab', 'Hands-on briefing combining radar sweeps with satellite frames.', 'https://satellite.imd.gov.in/', daysAgo(17), daysAgo(13));
    insLibItem.run('li_m4_2', 'lib_m4', 'PUBLICATIONS', 'Dual-Polarization Rainfall Estimation Verification', 'Comparison of Z-R relationships over coastal Odisha.', 'https://mausamjournal.imd.gov.in/', daysAgo(24), daysAgo(19));
    // Pending-but-eligible Mentor 5
    insLibItem.run('li_m5_1', 'lib_m5', 'STUDY_MATERIALS', 'Crop-Weather Calendar Quick Reference', 'Seasonal rainfall stage thresholds for kharif advisory bulletins.', 'https://imdagrimet.gov.in/', daysAgo(10), daysAgo(6));
    // Ineligible Mentor 6 (so Admin can inspect ineligible Mentor library!)
    insLibItem.run('li_m6_1', 'lib_m6', 'PROJECTS', 'Low-Cost Tipping Bucket Telemetry Bridge', 'Prototype script logging hourly precipitation pulses over serial.', 'https://mausam.imd.gov.in/', daysAgo(15), daysAgo(11));
    insLibItem.run('li_m6_2', 'lib_m6', 'OTHER', 'Field Sensor Calibration Spreadsheet Template', 'Standard offset worksheet for field observation teams.', 'https://mausam.imd.gov.in/', daysAgo(9), daysAgo(4));

    // Additional Competency Criteria (including BOTH role target) & Recruitment Requirement
    const insComp = db.prepare(`
      INSERT OR IGNORE INTO competency_criteria (id, target_role, title, skills_logic, skills_json, qualifications_logic, qualifications_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insComp.run(
      'cc_both_nowcast',
      'BOTH',
      'Severe Weather & Radar Faculty Pool',
      'OR',
      JSON.stringify(['Doppler Radar Interpretation', 'Satellite Remote Sensing', 'Severe Weather Nowcasting']),
      'OR',
      JSON.stringify(['MSc Meteorology', 'PhD Atmospheric Science']),
      daysAgo(6)
    );
    db.prepare(`
      INSERT OR IGNORE INTO recruitment_requirements (id, course_id, title, roles_needed, skills_logic, skills_json, qualifications_logic, qualifications_json, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?)
    `).run(
      'req_radar_2026',
      'crs_imd_302',
      'Doppler Radar Course Faculty & Mentor Pool',
      JSON.stringify(['COURSE_CREATOR', 'COURSE_MENTOR']),
      'AND',
      JSON.stringify(['Doppler Radar Interpretation']),
      'OR',
      JSON.stringify(['MSc Meteorology', 'PhD Atmospheric Science']),
      daysAgo(5)
    );

    // Two additional Published Courses
    const insCourse = db.prepare(`
      INSERT OR IGNORE INTO courses (id, code, title, description, category, difficulty, objectives, prerequisites, banner_url, status, certificate_mode, gate_passing_percent, avg_cohort_band_pp, high_score_top_percent, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insCourse.run(
      'crs_imd_302',
      'IMD-302',
      'Doppler Radar & Severe Weather Nowcasting',
      'Advanced short-range forecasting covering PPI/RHI radar scans, hail and squall line signatures, and rapid district-level nowcast bulletins.',
      'Radar Meteorology',
      'Advanced',
      'Interpret radar reflectivity (dBZ) products; Identify bow echoes and hook signatures; Issue 0–3 hour severe weather advisories.',
      'Completion of IMD-101 or operational synoptic desk experience.',
      '/src/assets/images/course_disaster_forecasting_1798133615177.jpg',
      'PUBLISHED',
      'AUTO',
      70,
      5,
      1,
      daysAgo(30),
      daysAgo(2)
    );
    insCourse.run(
      'crs_imd_401',
      'IMD-401',
      'Agrometeorological Advisories & District Forecasting',
      '',
      'Agrometeorology',
      'Intermediate',
      'Translate 5-day weather outlooks into crop-stage advisories; Evaluate soil moisture anomalies and heat stress indices.',
      'Basic familiarity with seasonal monsoon terminology.',
      '/src/assets/images/course_synoptic_weather_1798133612725.jpg',
      'PUBLISHED',
      'AUTO',
      60,
      5,
      1,
      daysAgo(22),
      daysAgo(1)
    );

    const insCA = db.prepare(`INSERT OR IGNORE INTO course_creator_assignments (id, course_id, creator_id, assigned_at) VALUES (?, ?, ?, ?)`);
    insCA.run('ca_4', 'crs_imd_302', 'usr_creator_3', daysAgo(30));
    insCA.run('ca_5', 'crs_imd_401', 'usr_creator_1', daysAgo(22));

    const insMA = db.prepare(`INSERT OR IGNORE INTO course_mentor_assignments (id, course_id, mentor_id, assigned_at) VALUES (?, ?, ?, ?)`);
    insMA.run('ma_4', 'crs_imd_302', 'usr_mentor_4', daysAgo(29));
    insMA.run('ma_5', 'crs_imd_401', 'usr_mentor_1', daysAgo(21));

    // Additional Enrollments
    const insEnr = db.prepare(`INSERT OR IGNORE INTO enrollments (id, course_id, trainee_id, enrolled_at) VALUES (?, ?, ?, ?)`);
    insEnr.run('enr_101_7', 'crs_imd_101', 'usr_trainee_7', daysAgo(18));
    insEnr.run('enr_101_8', 'crs_imd_101', 'usr_trainee_8', daysAgo(17));
    insEnr.run('enr_302_1', 'crs_imd_302', 'usr_trainee_1', daysAgo(15));
    insEnr.run('enr_302_2', 'crs_imd_302', 'usr_trainee_2', daysAgo(14));
    insEnr.run('enr_302_8', 'crs_imd_302', 'usr_trainee_8', daysAgo(12));
    insEnr.run('enr_302_10', 'crs_imd_302', 'usr_trainee_10', daysAgo(11));
    insEnr.run('enr_401_7', 'crs_imd_401', 'usr_trainee_7', daysAgo(10));
    insEnr.run('enr_401_9', 'crs_imd_401', 'usr_trainee_9', daysAgo(9));

    // Modules for IMD-302 & IMD-401
    const insMod = db.prepare(`
      INSERT OR IGNORE INTO modules (id, course_id, title, description, objectives, order_index, status, gate_test_id, published_at, created_by_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insMod.run('mod_302_1', 'crs_imd_302', 'Radar Reflectivity & Scan Geometry', 'Understand PPI, CAPPI, and vertical cross-section radar products.', 'Distinguish stratiform vs convective echoes; Estimate hail probability above 55 dBZ.', 1, 'PUBLISHED', 'tst_302_1', daysAgo(26), 'usr_mentor_4', daysAgo(26), daysAgo(26));
    insMod.run('mod_302_2', 'crs_imd_302', 'Squall Line & Bow Echo Diagnostics (Draft)', '', 'Identify rear-inflow jets and damaging wind gusts.', 2, 'DRAFT', null, null, 'usr_mentor_4', daysAgo(4), daysAgo(4));
    insMod.run('mod_401_1', 'crs_imd_401', 'Crop-Stage Weather Bulletins', 'Map rainfall forecasts to sowing, irrigation, and pest advisories.', 'Draft actionable district bulletins using threshold tables.', 1, 'PUBLISHED', null, daysAgo(18), 'usr_mentor_1', daysAgo(18), daysAgo(18));

    // Videos, Study Materials, Exercises, Gate Test for IMD-302
    db.prepare(`INSERT OR IGNORE INTO videos (id, module_id, title, description, url, duration_min, is_required, version, is_removed, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, 1, 0, ?)`).run(
      'vid_302_1a', 'mod_302_1', 'Interpreting dBZ Colour Scales', 'Visual briefing on reflectivity intensity thresholds.', 'https://mausam.imd.gov.in/', 15, daysAgo(25)
    );
    db.prepare(`INSERT OR IGNORE INTO study_materials (id, module_id, title, description, content_text, file_url, version, is_removed, created_at) VALUES (?, ?, ?, ?, ?, NULL, 1, 0, ?)`).run(
      'mat_302_1', 'mod_302_1', 'Nowcast Radar Echo Reference Sheet', '', 'Reflectivity values between 20–35 dBZ typically correspond to light-to-moderate rain. Values exceeding 50 dBZ indicate intense convective cores, and returns above 60 dBZ strongly suggest hail aloft. Ground clutter appears stationary near the radar site with near-zero radial velocity.', daysAgo(25)
    );
    db.prepare(`INSERT OR IGNORE INTO exercises (id, module_id, title, description, deadline_enabled, deadline_at, current_version, is_removed, created_at) VALUES (?, ?, ?, '', 0, NULL, 1, 0, ?)`).run(
      'ex_302_1', 'mod_302_1', 'Practice Check: Reflectivity Classification', daysAgo(23)
    );
    db.prepare(`INSERT OR IGNORE INTO assessment_versions (id, parent_type, parent_id, version_number, total_marks, time_limit_min, created_at) VALUES ('av_ex_302_1_v1', 'EXERCISE', 'ex_302_1', 1, 10, NULL, ?)`).run(daysAgo(23));
    db.prepare(`INSERT OR IGNORE INTO questions (id, assessment_version_id, prompt, options_json, correct_option_index, marks, explanation, order_index) VALUES ('q_ex302_1', 'av_ex_302_1_v1', 'Which Doppler radar reflectivity range strongly suggests intense convective precipitation?', ?, 2, 10, 'Values above 50 dBZ indicate heavy convective rainfall cores.', 0)`).run(JSON.stringify(['5–15 dBZ', '20–30 dBZ', '50–60+ dBZ', '0 dBZ']),);

    db.prepare(`INSERT OR IGNORE INTO tests (id, module_id, title, description, total_marks, time_limit_min, is_gate, deadline_enabled, deadline_at, current_version, is_removed, created_at) VALUES (?, ?, ?, ?, 20, 10, 1, 1, ?, 1, 0, ?)`).run(
      'tst_302_1', 'mod_302_1', 'Module 1 Gate Assessment: Radar Echo Mastery', 'Timed MCQ assessment for IMD-302 Module 1.', daysAhead(12), daysAgo(22)
    );
    db.prepare(`INSERT OR IGNORE INTO assessment_versions (id, parent_type, parent_id, version_number, total_marks, time_limit_min, created_at) VALUES ('av_tst_302_1_v1', 'TEST', 'tst_302_1', 1, 20, 10, ?)`).run(daysAgo(22));
    db.prepare(`INSERT OR IGNORE INTO questions (id, assessment_version_id, prompt, options_json, correct_option_index, marks, explanation, order_index) VALUES ('q_t302_1', 'av_tst_302_1_v1', 'What characteristic distinguishes ground clutter from moving precipitation echoes?', ?, 1, 10, 'Ground clutter remains stationary with near-zero radial velocity.', 0)`).run(JSON.stringify(['High reflectivity above 65 dBZ', 'Stationary position with near-zero radial velocity', 'Altitude above 12 km', 'Circular eye wall']),);
    db.prepare(`INSERT OR IGNORE INTO questions (id, assessment_version_id, prompt, options_json, correct_option_index, marks, explanation, order_index) VALUES ('q_t302_2', 'av_tst_302_1_v1', 'Which radar scan rotates 360° in azimuth at a fixed elevation angle?', ?, 0, 10, 'PPI (Plan Position Indicator) holds elevation constant while sweeping azimuth.', 1)`).run(JSON.stringify(['PPI (Plan Position Indicator)', 'RHI (Range Height Indicator)', 'Radiosonde profile', 'Anemometer sweep']),);

    // Chatbot entries for IMD-302 & IMD-401
    const insChat = db.prepare(`INSERT OR IGNORE INTO chatbot_source_content (id, course_id, source_type, title, content, tags) VALUES (?, ?, ?, ?, ?, ?)`);
    insChat.run('cb_10', 'crs_imd_302', 'GLOSSARY', 'dBZ (Decibels of Z)', 'Logarithmic unit expressing Doppler radar reflectivity factor. Higher dBZ values indicate larger or more concentrated hydrometeors such as heavy rain or hail.', 'dbz radar reflectivity hail rain');
    insChat.run('cb_11', 'crs_imd_302', 'FAQ', 'What is a PPI radar scan?', 'A Plan Position Indicator (PPI) scan holds elevation angle fixed while sweeping 360 degrees in azimuth, producing a horizontal map of echo intensity and velocity.', 'ppi scan radar azimuth elevation');
    insChat.run('cb_12', 'crs_imd_401', 'NOTE', 'District Agromet Advisory Structure', 'Combine observed 7-day rainfall, 5-day forecast trend, and crop phenological stage to issue clear irrigation, sowing, and pest management guidance.', 'agromet advisory crop rainfall district');

    // Cohort attempts on tst_302_1
    const attSeeds: Array<[string, string, number, number, number, number]> = [
      ['att_t302_u1', 'usr_trainee_1', 0, 18, 1, 20],
      ['att_t302_u2', 'usr_trainee_2', 0, 26, 0, 10],
      ['att_t302_u8', 'usr_trainee_8', 0, 21, 1, 20],
    ];
    for (const [attId, uId, ans0, sec0, ans1, total] of attSeeds) {
      db.prepare(`INSERT OR IGNORE INTO attempts (id, attempt_token, user_id, course_id, module_id, parent_type, parent_id, assessment_version_id, started_at, expires_at, status) VALUES (?, ?, ?, 'crs_imd_302', 'mod_302_1', 'TEST', 'tst_302_1', 'av_tst_302_1_v1', ?, ?, 'SUBMITTED')`).run(attId, `tok_${attId}`, uId, daysAgo(6), daysAgo(6));
      db.prepare(`INSERT OR IGNORE INTO answers (id, attempt_id, question_id, selected_option_index, time_spent_sec, is_correct) VALUES (?, ?, 'q_t302_1', 1, ?, 1)`).run(`ans_${attId}_0`, attId, sec0);
      db.prepare(`INSERT OR IGNORE INTO answers (id, attempt_id, question_id, selected_option_index, time_spent_sec, is_correct) VALUES (?, ?, 'q_t302_2', ?, 24, ?)`).run(`ans_${attId}_1`, attId, ans1 === 1 ? 0 : 1, ans1);
      const pct = (total / 20) * 100;
      db.prepare(`INSERT OR IGNORE INTO submissions (id, attempt_id, user_id, assessment_version_id, score_marks, total_marks, score_percent, is_late, passed, submitted_at) VALUES (?, ?, ?, 'av_tst_302_1_v1', ?, 20, ?, 0, ?, ?)`).run(`sub_${attId}`, attId, uId, total, pct, pct >= 70 ? 1 : 0, daysAgo(6));
      void ans0;
    }

    // Additional Opportunities (including one with empty optional description!)
    const insOpp = db.prepare(`
      INSERT OR IGNORE INTO opportunities (id, title, description, category, organization, deadline_at, link_url, is_archived, created_by_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
    `);
    insOpp.run('opp_5', 'Severe Weather Nowcast Innovation Sprint', 'Build low-latency radar echo classification workflows for coastal districts.', 'CONTESTS', 'National Atmospheric Lab', daysAhead(38), 'https://mausam.imd.gov.in/', 'usr_curator_3', daysAgo(5), daysAgo(5));
    insOpp.run('opp_6', 'Hydro-Meteorology Postgraduate Fellowship 2026', '', 'SCHOLARSHIPS', 'Indian Climate Research Trust', daysAhead(50), 'https://mausamjournal.imd.gov.in/', 'usr_curator_1', daysAgo(4), daysAgo(4));
    insOpp.run('opp_7', 'Operational Forecaster Certification Exam (Autumn)', 'Scheduled competency assessment for regional forecasting desks.', 'EXAMINATIONS', 'National Weather Board', daysAhead(60), 'https://ssc.gov.in/', 'usr_curator_3', daysAgo(3), daysAgo(3));

    // Additional Issues spanning ALL statuses (including <24h gate demo AND >=24h readdressal!)
    const insIssue = db.prepare(`
      INSERT OR IGNORE INTO issues (id, course_id, content_type, content_id, content_title, category, status, severity, sla_due_at, escalated, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insRep = db.prepare(`INSERT OR IGNORE INTO issue_reports (id, issue_id, reporter_id, comment, created_at) VALUES (?, ?, ?, ?, ?)`);
    const insCA_Act = db.prepare(`INSERT OR IGNORE INTO corrective_actions (id, issue_id, actor_id, description, created_at) VALUES (?, ?, ?, ?, ?)`);
    const insVote = db.prepare(`INSERT OR IGNORE INTO issue_votes (id, issue_id, reporter_id, vote_yes, voted_at) VALUES (?, ?, ?, ?, ?)`);

    // RESOLVED issue (current year, 14 days ago)
    insIssue.run('iss_resolved_3', 'crs_imd_101', 'STUDY_MATERIAL', 'mat_101_1', 'Field Notes: SYNOP Code Reference Guide', 'Formatting / Typo', 'RESOLVED', 'NORMAL', hoursAhead(12), 0, daysAgo(14), daysAgo(10));
    insRep.run('ir_res_1', 'iss_resolved_3', 'usr_trainee_1', 'Minor spacing typo in the 4PPPP example line.', daysAgo(14));
    insRep.run('ir_res_2', 'iss_resolved_3', 'usr_trainee_3', 'Confirmed typo on page 1 reference block.', daysAgo(13));
    insCA_Act.run('ca_iss_3', 'iss_resolved_3', 'usr_mentor_1', 'Corrected spacing and verified example formatting.', daysAgo(11));
    insVote.run('iv_res_1', 'iss_resolved_3', 'usr_trainee_1', 1, daysAgo(10));
    insVote.run('iv_res_2', 'iss_resolved_3', 'usr_trainee_3', 1, daysAgo(10));

    // READDRESSAL_REQUIRED issue (created 72h ago >= 24h, both reporters voted No!)
    insIssue.run('iss_readdressal_4', 'crs_imd_204', 'STUDY_MATERIAL', 'mat_204_1', 'INSAT-3DR Channel Characteristics Sheet', 'Clarity / Incomplete', 'READDRESSAL_REQUIRED', 'NORMAL', hoursAhead(18), 0, hoursAgo(72), hoursAgo(12));
    insRep.run('ir_read_1', 'iss_readdressal_4', 'usr_trainee_2', 'Water vapour wavelength band notes need night-time example.', hoursAgo(72));
    insRep.run('ir_read_2', 'iss_readdressal_4', 'usr_trainee_1', 'Still missing comparative dry-slot brightness values.', hoursAgo(68));
    insCA_Act.run('ca_iss_4', 'iss_readdressal_4', 'usr_mentor_2', 'Added brief wavelength summary table.', hoursAgo(20));
    insVote.run('iv_read_1', 'iss_readdressal_4', 'usr_trainee_2', 0, hoursAgo(14));
    insVote.run('iv_read_2', 'iss_readdressal_4', 'usr_trainee_1', 0, hoursAgo(12));

    // < 24 HOURS GATE DEMO ISSUE (created 2h ago, R/N = 100%, Y/N = 0%, STILL WAITING_FOR_RESPONSES!)
    insIssue.run('iss_wait24h_5', 'crs_imd_302', 'VIDEO', 'vid_302_1a', 'Interpreting dBZ Colour Scales', 'Audio / Technical Error', 'WAITING_FOR_RESPONSES', 'NORMAL', hoursAhead(118), 0, hoursAgo(2), hoursAgo(1));
    insRep.run('ir_w24_1', 'iss_wait24h_5', 'usr_trainee_1', 'Slight caption lag around minute 4.', hoursAgo(2));
    insRep.run('ir_w24_2', 'iss_wait24h_5', 'usr_trainee_2', 'Caption lag also observed on desktop browser.', hoursAgo(2));
    insCA_Act.run('ca_iss_5', 'iss_wait24h_5', 'usr_mentor_4', 'Re-synced subtitle file timestamp offset.', hoursAgo(1));
    insVote.run('iv_w24_1', 'iss_wait24h_5', 'usr_trainee_1', 0, hoursAgo(1));
    insVote.run('iv_w24_2', 'iss_wait24h_5', 'usr_trainee_2', 0, hoursAgo(1));

    // OPEN multi-report issue in IMD-302 (MEDIUM severity volume: 4 reports if threshold_y = 3, else LOW)
    insIssue.run('iss_open_6', 'crs_imd_302', 'TEST', 'tst_302_1', 'Module 1 Gate Assessment: Radar Echo Mastery', 'Technical / Display', 'OPEN', 'MEDIUM', hoursAhead(48), 0, daysAgo(2), daysAgo(1));
    insRep.run('ir_o6_1', 'iss_open_6', 'usr_trainee_1', 'Timer display overlaps question counter on narrow mobile screens.', daysAgo(2));
    insRep.run('ir_o6_2', 'iss_open_6', 'usr_trainee_2', 'Saw same minor clipping at 360px width.', daysAgo(2));
    insRep.run('ir_o6_3', 'iss_open_6', 'usr_trainee_8', 'Confirmed on portrait phone viewport.', daysAgo(1));
    insRep.run('ir_o6_4', 'iss_open_6', 'usr_trainee_10', 'Please add padding below full-screen header.', daysAgo(1));

    // Historical RESOLVED issue from previous year (for Yearly analytics view!)
    insIssue.run('iss_hist_2025', 'crs_imd_099', 'STUDY_MATERIAL', 'mat_101_2', 'Archived Climatology Ledger Template', 'Formatting / Typo', 'RESOLVED', 'NORMAL', daysAgo(400), 0, daysAgo(410), daysAgo(405));
    insRep.run('ir_hist_1', 'iss_hist_2025', 'usr_trainee_1', 'Column header mismatch in archived PDF worksheet.', daysAgo(410));
    insCA_Act.run('ca_iss_hist', 'iss_hist_2025', 'usr_mentor_1', 'Replaced PDF worksheet header row.', daysAgo(406));
    insVote.run('iv_hist_1', 'iss_hist_2025', 'usr_trainee_1', 1, daysAgo(405));

    db.prepare(`INSERT INTO seed_meta (key, applied_at) VALUES ('dev_v2', ?)`).run(new Date().toISOString());
  });
  console.log('Applied additive development seed dev_v2.');
}

// =====================================================================
// ADDITIVE DEVELOPMENT SEED: dev_v3
// Live classes (live/upcoming/past/cancelled), AI Doubt Solver docs,
// DRAFT course (IMD-501), Certificates (REISSUED/REVOKED/EXTERNAL_UPLOAD),
// Content proposals, Archived opportunities, Announcements & Notifications.
// Strictly INSERT OR IGNORE; never deletes or resets existing rows.
// =====================================================================
if (!hasDevV3) {
  withTransaction(() => {
    const ts = new Date().toISOString();
    const minutesFromNow = (m: number) => new Date(now.getTime() + m * 60 * 1000).toISOString();

    // 1. Additional fictional accounts across roles
    const insUser = db.prepare(`
      INSERT OR IGNORE INTO users (id, email, password_hash, full_name, role, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 1, ?, ?)
    `);
    const v3Users: Array<[string, string, string, string]> = [
      ['usr_trainee_11', 'nisha.rao@cc.dev', 'Nisha Rao', 'TRAINEE'],
      ['usr_trainee_12', 'siddharth.joshi@cc.dev', 'Siddharth Joshi', 'TRAINEE'],
      ['usr_creator_5', 'dr.deepak.verma@cc.dev', 'Dr. Deepak Verma', 'COURSE_CREATOR'],
      ['usr_curator_3', 'varun.malhotra@cc.dev', 'Varun Malhotra', 'OPPORTUNITY_CURATOR'],
      ['usr_admin_3', 'governance.admin@cc.dev', 'Anirudh Deshpande', 'ADMIN'],
    ];
    for (const [id, email, name, role] of v3Users) {
      insUser.run(id, email, hash, name, role, daysAgo(20), daysAgo(2));
    }

    const insTraineeProf = db.prepare(`
      INSERT OR IGNORE INTO trainee_profiles (id, user_id, organization, state, bio, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insTraineeProf.run('tp_11', 'usr_trainee_11', 'State Disaster Management Unit', 'Kerala', 'Coastal cyclone preparedness analyst.', daysAgo(20));
    insTraineeProf.run('tp_12', 'usr_trainee_12', 'District Meteorological Cell', 'Maharashtra', 'Junior observer specializing in radar reflectivity logs.', daysAgo(18));

    db.prepare(`
      INSERT OR IGNORE INTO trainer_profiles (id, user_id, designation, department, bio, approval_status, years_exp, created_at)
      VALUES (?, ?, ?, ?, ?, 'PENDING', ?, ?)
    `).run('trp_c5', 'usr_creator_5', 'Associate Professor', 'Marine Meteorology', 'Coastal storm surge modelling and numerical wave forecasting specialist.', 9, daysAgo(12));
    db.prepare(`INSERT OR IGNORE INTO trainer_libraries (id, trainer_id) VALUES (?, ?)`).run('lib_c5', 'usr_creator_5');
    db.prepare(`
      INSERT OR IGNORE INTO trainer_library_items (id, library_id, section, title, description, resource_url, uploaded_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run('li_c5_1', 'lib_c5', 'RESEARCH_PAPERS', 'Bay of Bengal Storm Surge Ensembles', 'Comparative sensitivity study of coastal bathymetry grids.', 'https://mausam.imd.gov.in/', daysAgo(10), daysAgo(5));

    // 2. Draft course (IMD-501) so PUBLISHED + DRAFT + ARCHIVED are all represented
    db.prepare(`
      INSERT OR IGNORE INTO courses (id, code, title, description, category, difficulty, objectives, prerequisites, banner_url, status, certificate_mode, gate_passing_percent, avg_cohort_band_pp, high_score_top_percent, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 'DRAFT', 'AUTO', 65, 5, 1, ?, ?)
    `).run(
      'crs_imd_501',
      'IMD-501',
      'Marine & Coastal Cyclone Forecasting',
      'Upcoming operational curriculum covering cyclone genesis, Dvorak intensity estimation, and coastal warning bulletins.',
      'Marine Meteorology',
      'Advanced',
      'Estimate cyclone intensity using satellite patterns and issue structured coastal bulletins.',
      'Completion of IMD-101 or equivalent synoptic background.',
      daysAgo(14),
      daysAgo(2)
    );
    db.prepare(`INSERT OR IGNORE INTO course_creator_assignments (id, course_id, creator_id, assigned_at) VALUES (?, ?, ?, ?)`).run('cca_501', 'crs_imd_501', 'usr_creator_1', daysAgo(14));
    db.prepare(`INSERT OR IGNORE INTO course_mentor_assignments (id, course_id, mentor_id, assigned_at) VALUES (?, ?, ?, ?)`).run('cma_501', 'crs_imd_501', 'usr_mentor_1', daysAgo(13));
    db.prepare(`
      INSERT OR IGNORE INTO modules (id, course_id, title, description, objectives, order_index, status, gate_test_id, published_at, created_by_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 0, 'DRAFT', NULL, NULL, ?, ?, ?)
    `).run('mod_501_1', 'crs_imd_501', 'Cyclone Genesis & Track Cones', 'Draft outline covering sea-surface temperature thresholds and steering flow.', 'Identify favorable basin conditions for cyclogenesis.', 'usr_mentor_1', daysAgo(10), daysAgo(2));

    // 3. Additional enrollments so primary demo trainee showcases multi-course Live Classes & AI Doubt Solver
    const insEnr = db.prepare(`INSERT OR IGNORE INTO enrollments (id, course_id, trainee_id, enrolled_at) VALUES (?, ?, ?, ?)`);
    insEnr.run('enr_204_1', 'crs_imd_204', 'usr_trainee_1', daysAgo(12));
    insEnr.run('enr_401_1', 'crs_imd_401', 'usr_trainee_1', daysAgo(8));
    insEnr.run('enr_101_11', 'crs_imd_101', 'usr_trainee_11', daysAgo(15));
    insEnr.run('enr_204_11', 'crs_imd_204', 'usr_trainee_11', daysAgo(12));
    insEnr.run('enr_302_12', 'crs_imd_302', 'usr_trainee_12', daysAgo(11));
    insEnr.run('enr_401_12', 'crs_imd_401', 'usr_trainee_12', daysAgo(9));

    // 4. Enrich existing meetings metadata safely (only if updated_at IS NULL) + add Live Now, Upcoming, Past, and Cancelled Live Classes
    db.prepare(`UPDATE meetings SET platform = 'Google Meet', duration_minutes = 60, status = 'SCHEDULED', updated_at = ? WHERE id = 'mtg_1' AND updated_at IS NULL`).run(ts);
    db.prepare(`UPDATE meetings SET platform = 'Zoom', duration_minutes = 45, status = 'SCHEDULED', updated_at = ? WHERE id = 'mtg_2' AND updated_at IS NULL`).run(ts);
    db.prepare(`UPDATE meetings SET platform = 'Microsoft Teams', duration_minutes = 75, status = 'SCHEDULED', updated_at = ? WHERE id = 'mtg_3' AND updated_at IS NULL`).run(ts);

    const insMeeting = db.prepare(`
      INSERT OR IGNORE INTO meetings (id, course_id, host_id, title, meeting_type, scheduled_at, duration_minutes, platform, status, link_url, notes, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    // LIVE NOW session (started 10 min ago, 90 min duration)
    insMeeting.run('mtg_v3_live', 'crs_imd_101', 'usr_mentor_1', 'Live Practical: Reading Today’s Synoptic Surface Chart', 'GROUP', minutesFromNow(-10), 90, 'Google Meet', 'SCHEDULED', 'https://meet.jit.si/capacity-connect-imd101-synoptic', 'Keep the printed surface station model legend open. Demo live session link.', ts);
    // Upcoming sessions across courses
    insMeeting.run('mtg_v3_up_1', 'crs_imd_302', 'usr_mentor_4', 'Doppler Reflectivity & Velocity Aliasing Lab', 'GROUP', hoursAhead(28), 60, 'Zoom', 'SCHEDULED', 'https://meet.jit.si/capacity-connect-imd302-radar', 'We will inspect convective bow-echo radar frames together.', ts);
    insMeeting.run('mtg_v3_up_2', 'crs_imd_401', 'usr_mentor_2', 'Kharif Advisory Bulletin Writing Workshop', 'DOUBT_SESSION', hoursAhead(52), 60, 'Microsoft Teams', 'SCHEDULED', 'https://meet.jit.si/capacity-connect-imd401-agro', 'Bring one district rainfall anomaly table for peer review.', ts);
    insMeeting.run('mtg_v3_up_3', 'crs_imd_204', 'usr_mentor_2', 'Satellite Cloud-Top Temperature Q&A', 'DOUBT_SESSION', hoursAhead(96), 45, 'Jitsi Meet', 'SCHEDULED', 'https://meet.jit.si/capacity-connect-imd204-sat', 'Focused doubt-clearing ahead of the Module 2 assessment deadline.', ts);
    // Past completed sessions
    insMeeting.run('mtg_v3_past_1', 'crs_imd_101', 'usr_mentor_1', 'Orientation: Course Structure & Gate Assessment Rules', 'GROUP', daysAgo(6), 60, 'Google Meet', 'SCHEDULED', 'https://meet.jit.si/capacity-connect-imd101-orient', 'Covered video completion rules and gate test attempt policies.', ts);
    insMeeting.run('mtg_v3_past_2', 'crs_imd_302', 'usr_mentor_4', 'Introduction to C-Band & S-Band Radar Hardware', 'GROUP', daysAgo(4), 60, 'Zoom', 'SCHEDULED', 'https://meet.jit.si/capacity-connect-imd302-intro', 'Walkthrough of wavelength attenuation trade-offs.', ts);
    // Cancelled session
    insMeeting.run('mtg_v3_canc_1', 'crs_imd_204', 'usr_mentor_2', 'Extra Night-Time IR Interpretation Drill', 'GROUP', hoursAhead(18), 45, 'Google Meet', 'CANCELLED', 'https://meet.jit.si/capacity-connect-imd204-extra', 'Cancelled due to overlapping regional forecast briefing; rescheduled next week.', ts);

    // 5. Rich AI Doubt Solver local retrieval knowledge base across IMD-101, IMD-204, IMD-302, IMD-401
    const insDoc = db.prepare(`INSERT OR IGNORE INTO chatbot_source_content (id, course_id, source_type, title, content, tags) VALUES (?, ?, ?, ?, ?, ?)`);
    insDoc.run('cbd_v3_101_1', 'crs_imd_101', 'FAQ', 'Completing a Module Gate Test', 'A module is marked complete only after all required videos are opened and the designated gate assessment is passed at or above the Course Creator passing threshold. Optional materials and simulations do not affect completion.', 'gate test complete module passing threshold videos');
    insDoc.run('cbd_v3_101_2', 'crs_imd_101', 'NOTE', 'Geostrophic Wind Balance Summary', 'Above the planetary boundary layer where friction is negligible, geostrophic wind flows parallel to straight isobars because the horizontal pressure gradient force exactly balances the Coriolis force.', 'geostrophic wind balance coriolis pressure gradient force isobar');
    insDoc.run('cbd_v3_204_1', 'crs_imd_204', 'NOTE', 'Visible vs Infrared Satellite Imagery', 'Visible channels measure reflected sunlight and distinguish cloud thickness during daytime only. Infrared (IR) channels measure thermal emission around 10.8 micrometers, working day and night to reveal cloud-top temperature and height.', 'visible infrared satellite imagery brightness temperature daytime night');
    insDoc.run('cbd_v3_204_2', 'crs_imd_204', 'GLOSSARY', 'Water Vapour Channel (6.7 µm)', 'The water vapour channel detects mid-to-upper tropospheric moisture and dry slots, making upper-level troughs, jet streams, and cyclonic circulation centers visible even without low clouds.', 'water vapour channel upper level trough dry slot moisture');
    insDoc.run('cbd_v3_204_3', 'crs_imd_204', 'NOTE', 'Convective Cloud Top Brightness Temperature', 'Deep convective cumulonimbus towers reach cold upper-tropospheric altitudes, producing very low IR brightness temperatures (often below -60°C) that indicate intense updrafts and heavy precipitation risk.', 'convective cloud top brightness temperature cumulonimbus');
    insDoc.run('cbd_v3_302_1', 'crs_imd_302', 'GLOSSARY', 'dBZ (Decibels of Z)', 'dBZ is a logarithmic measure of radar reflectivity factor proportional to raindrop size and concentration. Values above 40 dBZ typically indicate heavy rain, while values above 55 dBZ suggest hail or severe convective cores.', 'dbz radar reflectivity heavy rain hail');
    insDoc.run('cbd_v3_302_2', 'crs_imd_302', 'NOTE', 'Radial Velocity Aliasing', 'Doppler velocity aliasing (folding) occurs when actual wind speed exceeds the radar Nyquist velocity, causing inbound winds to suddenly appear as outbound colors. Increasing PRF or using dual-PRF dealiasing resolves the fold.', 'radial velocity aliasing nyquist folding doppler');
    insDoc.run('cbd_v3_302_3', 'crs_imd_302', 'FAQ', 'Hook Echo Interpretation in Nowcasting', 'A hook echo is a curved appendage on the rear flank of a supercell reflectivity pattern caused by rain wrapping around a rotating mesocyclone. Combined with a strong velocity couplet, it signals elevated severe wind or tornado risk.', 'hook echo supercell nowcasting mesocyclone');
    insDoc.run('cbd_v3_401_1', 'crs_imd_401', 'NOTE', 'Kharif Crop-Weather Advisory Stages', 'Kharif agrometeorological advisories divide decisions across sowing window, vegetative growth, flowering, grain filling, and harvest maturity—matching rainfall forecasts and dry-spell warnings to field operations.', 'kharif crop weather advisory stages sowing harvest');
    insDoc.run('cbd_v3_401_2', 'crs_imd_401', 'GLOSSARY', 'Soil Moisture Balance for Irrigation', 'Soil moisture balance tracks rainfall and irrigation inflows minus evapotranspiration and deep percolation outflows. When available soil water drops below the crop stress threshold, advisories recommend supplemental irrigation.', 'soil moisture balance irrigation evapotranspiration');

    // 6. Diverse Certificates across VALID, REISSUED, REVOKED, AUTO, and EXTERNAL_UPLOAD
    const insCert = db.prepare(`
      INSERT OR IGNORE INTO certificates (id, certificate_hash, user_id, course_id, mode_issued, status, external_file, external_mime, issued_by_id, issued_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?)
    `);
    insCert.run('cert_v3_reissued', 'CC2026B8D1E4F902A7C5E3198201BCDE', 'usr_trainee_2', 'crs_imd_101', 'AUTO', 'REISSUED', 'usr_creator_1', daysAgo(15), daysAgo(5));
    insCert.run('cert_v3_revoked', 'CC2026C4A92F01B7D8E234561098FEDC', 'usr_trainee_3', 'crs_imd_099', 'AUTO', 'REVOKED', 'usr_creator_1', daysAgo(90), daysAgo(20));
    insCert.run('cert_v3_ext', 'CC2026D7F51A88C3B9E447123045ABCD', 'usr_trainee_2', 'crs_imd_204', 'EXTERNAL_UPLOAD', 'VALID', 'usr_creator_2', daysAgo(10), daysAgo(10));

    // 7. Ensure opp_3 displays neutral scholarship naming without removing row/ID/bookmarks
    db.prepare(`
      UPDATE opportunities
      SET title = 'Young Climate Fellow Scholarship',
          organization = 'National Atmospheric Fellowship Desk'
      WHERE id = 'opp_3' AND organization <> 'National Atmospheric Fellowship Desk'
    `).run();

    // Additional opportunities (active + archived) and bookmarks
    const insOpp = db.prepare(`
      INSERT OR IGNORE INTO opportunities (id, title, description, category, organization, deadline_at, link_url, is_archived, created_by_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insOpp.run('opp_v3_8', 'Coastal Hazard Early-Warning Design Challenge', 'Annual national problem-solving track for community-ready cyclone alert products.', 'CONTESTS', 'National Meteorological Council', daysAhead(45), 'https://mausam.imd.gov.in/', 0, 'usr_curator_1', daysAgo(3), daysAgo(1));
    insOpp.run('opp_v3_9', 'Postgraduate Climate Informatics Grant 2027', 'Supports applied data pipelines for open hydrometeorological archives.', 'SCHOLARSHIPS', 'Earth Sciences Grant Board', daysAhead(75), 'https://mausam.imd.gov.in/', 0, 'usr_curator_3', daysAgo(2), daysAgo(1));
    insOpp.run('opp_v3_arch_1', 'Monsoon Verification Symposium 2025', 'Archived submission window for the 2025 seasonal verification workshop.', 'CONTESTS', 'Synoptic Research Forum', daysAgo(120), 'https://mausam.imd.gov.in/', 1, 'usr_curator_1', daysAgo(180), daysAgo(110));
    insOpp.run('opp_v3_arch_2', 'Regional Observer Entrance Examination (Spring)', 'Completed spring recruitment cycle examination notice.', 'EXAMINATIONS', 'Public Weather Services Board', daysAgo(90), 'https://mausam.imd.gov.in/', 1, 'usr_curator_3', daysAgo(150), daysAgo(85));

    db.prepare(`INSERT OR IGNORE INTO bookmarks (user_id, opportunity_id, created_at) VALUES (?, ?, ?)`).run('usr_trainee_1', 'opp_1', daysAgo(5));
    db.prepare(`INSERT OR IGNORE INTO bookmarks (user_id, opportunity_id, created_at) VALUES (?, ?, ?)`).run('usr_trainee_1', 'opp_v3_8', daysAgo(2));

    // 8. Additional Announcements (EVERYONE and MENTORS_ONLY)
    const insAnn = db.prepare(`INSERT OR IGNORE INTO announcements (id, course_id, author_id, title, body, visibility, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`);
    insAnn.run('ann_v3_1', 'crs_imd_101', 'usr_mentor_1', 'Live Synoptic Chart Lab Today', 'Join the live practical session to walk through today’s surface isobar analysis together. Link available in Live Classes.', 'EVERYONE', hoursAgo(3));
    insAnn.run('ann_v3_2', 'crs_imd_302', 'usr_creator_1', 'Mentor Calibration Note: Radar Case Files', 'Please align Week 2 quiz explanations with the updated attenuation notes before publishing Module 2.', 'MENTORS_ONLY', daysAgo(2));
    insAnn.run('ann_v3_3', 'crs_imd_401', 'usr_mentor_2', 'Optional Agro-Bulletin Templates Posted', 'Review the kharif stage checklist before attending this week’s doubt session.', 'EVERYONE', daysAgo(1));

    // 9. Content modification proposals (PENDING + REJECTED)
    const insProp = db.prepare(`
      INSERT OR IGNORE INTO content_modification_proposals (id, course_id, module_id, mentor_id, reviewed_by_id, content_type, content_id, action, proposed_json, reason, status, rejection_reason, created_at, reviewed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insProp.run('prop_v3_1', 'crs_imd_101', 'mod_101_1', 'usr_mentor_1', null, 'VIDEO', 'vid_101_1a', 'EDIT', JSON.stringify({ title: 'Surface Chart Plotting Fundamentals (Updated 2026)' }), 'Clarify station model wind-barb symbology in video title.', 'PENDING', null, daysAgo(1), null);
    insProp.run('prop_v3_2', 'crs_imd_204', 'mod_204_1', 'usr_mentor_2', 'usr_creator_2', 'STUDY_MATERIAL', 'mat_204_1', 'REMOVE', JSON.stringify({ title: 'Channel Comparison Sheet' }), 'Proposed condensing into Module 2 handout.', 'REJECTED', 'Retain the standalone sheet in Module 1 so beginners can reference it before advancing.', daysAgo(5), daysAgo(3));

    // 10. Notifications across all 5 roles
    const insNotif = db.prepare(`INSERT OR IGNORE INTO notifications (id, user_id, title, message, type, link_url, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    insNotif.run('ntf_v3_t1', 'usr_trainee_1', 'Live Class Starting Now', 'IMD-101: Live Practical: Reading Today’s Synoptic Surface Chart is open to join.', 'MEETING', '/trainee/live-classes', 0, hoursAgo(1));
    insNotif.run('ntf_v3_t2', 'usr_trainee_1', 'AI Doubt Solver Ready', 'Try asking questions grounded in IMD-101, IMD-204, IMD-302, or IMD-401 notes.', 'SYSTEM', '/trainee/doubt-solver', 0, hoursAgo(4));
    insNotif.run('ntf_v3_c1', 'usr_creator_1', 'Pending Content Modification Proposal', 'Prof. Vikram Singh proposed an edit to a published video in IMD-101.', 'APPROVAL', '/creator/approvals', 0, daysAgo(1));
    insNotif.run('ntf_v3_m1', 'usr_mentor_2', 'Proposal Decision Recorded', 'Your removal proposal in IMD-204 was reviewed with feedback.', 'APPROVAL', '/mentor/proposals', 0, daysAgo(3));
    insNotif.run('ntf_v3_a1', 'usr_admin_1', 'New Trainer Account Pending Approval', 'Dr. Deepak Verma (Course Creator) is awaiting account verification.', 'SYSTEM', '/admin/users', 0, daysAgo(2));

    db.prepare(`INSERT INTO seed_meta (key, applied_at) VALUES ('dev_v3', ?)`).run(ts);
  });
  console.log('Applied additive development seed dev_v3.');
}

console.log('CAPACITY CONNECT development seed complete.');
console.log('Development-only accounts password:', DEV_PASSWORD);
console.log('Verified certificate hash: CC2026A7F49E12B8D301C58E4409F1AB');
void crypto;
