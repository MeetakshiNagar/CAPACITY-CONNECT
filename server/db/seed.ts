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

const existing = db.prepare(`SELECT key FROM seed_meta WHERE key = 'dev_v1'`).get();
if (existing) {
  console.log('Development seed dev_v1 already applied. Skipping.');
  process.exit(0);
}

const DEV_PASSWORD = 'CcDevUser!2026';
const hash = bcrypt.hashSync(DEV_PASSWORD, 10);

const now = new Date();
const daysAgo = (d: number) => new Date(now.getTime() - d * 86400 * 1000).toISOString();
const daysAhead = (d: number) => new Date(now.getTime() + d * 86400 * 1000).toISOString();
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
const hoursAhead = (h: number) => new Date(now.getTime() + h * 3600 * 1000).toISOString();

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

  // Mark seed complete
  db.prepare(`INSERT INTO seed_meta (key, applied_at) VALUES ('dev_v1', ?)`).run(new Date().toISOString());
});

console.log('Seeded CAPACITY CONNECT development database successfully.');
console.log('Development-only accounts password:', DEV_PASSWORD);
console.log('Verified certificate hash: CC2026A7F49E12B8D301C58E4409F1AB');
void crypto;
