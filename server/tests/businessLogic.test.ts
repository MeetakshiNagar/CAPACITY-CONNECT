import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateIssueResolution,
  getReaddressalGateInfo,
  computeIssueStatusBreakdown,
  READDRESSAL_WAIT_HOURS,
  classifyIssueSeverity,
  getSlaHoursForSeverity,
  evaluateCompetencyEligibility,
  computeQuestionTimeAnalytics,
  retrieveCourseAnswer,
  isAllowedSimulationUrl,
  generateCertificateHash,
  sanitizeSafeHttpUrl,
} from '../services/domainLogic.ts';

test('Issue Resolution — exact integer/rational math transitions (Section 16)', () => {
  // Rule 1: Y/N >= p% resolves immediately even when R/N < m%
  assert.equal(evaluateIssueResolution(10, 6, 6, 60, 80), 'RESOLVED');
  assert.equal(evaluateIssueResolution(3, 2, 2, 66, 100), 'RESOLVED');

  // Floating-point boundary check: 2/3 = 66.666...% is strictly < 67%
  assert.equal(evaluateIssueResolution(3, 2, 2, 67, 60), 'READDRESSAL_REQUIRED');
  assert.equal(evaluateIssueResolution(3, 2, 2, 67, 70), 'WAITING_FOR_RESPONSES');

  // Exact equality boundary for rule 2: R/N == m% with Y/N < p%
  assert.equal(evaluateIssueResolution(5, 2, 4, 60, 80), 'READDRESSAL_REQUIRED');

  // Neither threshold met -> wait for responses
  assert.equal(evaluateIssueResolution(10, 3, 5, 60, 70), 'WAITING_FOR_RESPONSES');

  // Zero reporters guard
  assert.equal(evaluateIssueResolution(0, 0, 0, 50, 50), 'WAITING_FOR_RESPONSES');
});

test('Issue Severity — volume-only classification (Section 16)', () => {
  assert.equal(classifyIssueSeverity(1, 2, 5, 10), 'NORMAL');
  assert.equal(classifyIssueSeverity(2, 2, 5, 10), 'NORMAL');
  assert.equal(classifyIssueSeverity(3, 2, 5, 10), 'LOW');
  assert.equal(classifyIssueSeverity(5, 2, 5, 10), 'LOW');
  assert.equal(classifyIssueSeverity(6, 2, 5, 10), 'MEDIUM');
  assert.equal(classifyIssueSeverity(10, 2, 5, 10), 'MEDIUM');
  assert.equal(classifyIssueSeverity(11, 2, 5, 10), 'HIGH');

  const cfg = { normal_hours: 72, low_hours: 48, medium_hours: 24, high_hours: 12 };
  assert.equal(getSlaHoursForSeverity('NORMAL', cfg), 72);
  assert.equal(getSlaHoursForSeverity('HIGH', cfg), 12);
});

test('Competency Mapping — deterministic AND/OR matching with zero ranking (Section 12)', () => {
  // Both groups must pass: Skills (AND) AND Qualifications (OR)
  const eligible = evaluateCompetencyEligibility({
    candidateSkills: ['Synoptic Analysis', 'NWP Modeling', 'Python'],
    candidateQualifications: ['M.Sc. Atmospheric Science'],
    requiredSkills: ['Synoptic Analysis', 'NWP Modeling'],
    skillsLogic: 'AND',
    requiredQualifications: ['Ph.D. Meteorology', 'M.Sc. Atmospheric Science'],
    qualificationsLogic: 'OR',
  });
  assert.equal(eligible.eligible, true);
  assert.equal(eligible.skillsResult.satisfied, true);
  assert.equal(eligible.qualificationsResult.satisfied, true);

  // Fails when Skills pass but Qualifications fail
  const failQuals = evaluateCompetencyEligibility({
    candidateSkills: ['Synoptic Analysis', 'NWP Modeling'],
    candidateQualifications: ['B.Sc. Physics'],
    requiredSkills: ['Synoptic Analysis', 'NWP Modeling'],
    skillsLogic: 'AND',
    requiredQualifications: ['Ph.D. Meteorology', 'M.Sc. Atmospheric Science'],
    qualificationsLogic: 'OR',
  });
  assert.equal(failQuals.eligible, false);
  assert.equal(failQuals.skillsResult.satisfied, true);
  assert.equal(failQuals.qualificationsResult.satisfied, false);

  // Fails when Qualifications pass but Skills (AND) is missing one item
  const failSkills = evaluateCompetencyEligibility({
    candidateSkills: ['synoptic analysis'], // case-insensitive check
    candidateQualifications: ['Ph.D. Meteorology'],
    requiredSkills: ['Synoptic Analysis', 'Radar Interpretation'],
    skillsLogic: 'AND',
    requiredQualifications: ['Ph.D. Meteorology'],
    qualificationsLogic: 'AND',
  });
  assert.equal(failSkills.eligible, false);
  assert.deepEqual(failSkills.skillsResult.missing, ['Radar Interpretation']);
});

test('Assessment Analytics — Average ±band pp and Top % with ties (Section 10)', () => {
  const attempts = [
    { userId: 'u1', scorePercent: 100, answers: [{ questionId: 'q1', orderIndex: 0, timeSpentSec: 12, isCorrect: true }] },
    { userId: 'u2', scorePercent: 100, answers: [{ questionId: 'q1', orderIndex: 0, timeSpentSec: 18, isCorrect: true }] },
    { userId: 'u3', scorePercent: 75, answers: [{ questionId: 'q1', orderIndex: 0, timeSpentSec: 30, isCorrect: true }] },
    { userId: 'u4', scorePercent: 75, answers: [{ questionId: 'q1', orderIndex: 0, timeSpentSec: 36, isCorrect: false }] },
    { userId: 'u5', scorePercent: 25, answers: [{ questionId: 'q1', orderIndex: 0, timeSpentSec: 45, isCorrect: false }] },
  ];
  // Mean = (100+100+75+75+25)/5 = 75. Band ±5 => [70, 80] => u3, u4 (avg time 33s)
  // Top 1% of 5 => ceil(0.05) = 1st cutoff = 100 => BOTH u1 & u2 tied at 100 (avg time 15s)
  const result = computeQuestionTimeAnalytics({
    currentUserId: 'u3',
    attempts,
    bandPp: 5,
    topPercent: 1,
  });
  assert.equal(result.sufficientData, true);
  assert.equal(result.meanScore, 75);
  assert.equal(result.averageCohortCount, 2);
  assert.equal(result.highScoreCohortCount, 2);
  assert.equal(result.questions[0].currentTraineeSec, 30);
  assert.equal(result.questions[0].averageCohortSec, 33);
  assert.equal(result.questions[0].highScoreCohortSec, 15);

  // Insufficient cohort size must explicitly flag insufficientData instead of inventing values
  const small = computeQuestionTimeAnalytics({
    currentUserId: 'u1',
    attempts: [attempts[0]],
    bandPp: 5,
    topPercent: 1,
  });
  assert.equal(small.sufficientData, false);
  assert.equal(small.questions[0].averageCohortSec, null);
  assert.equal(small.questions[0].highScoreCohortSec, null);
});

test('Course Chatbot — local deterministic TF-IDF retrieval without external AI (Section 19)', () => {
  const docs = [
    {
      id: 'd1',
      sourceType: 'NOTE',
      title: 'Geostrophic Wind Balance',
      content: 'Occurs when the horizontal pressure gradient force balances the Coriolis force above the friction layer.',
      tags: 'synoptic isobars coriolis',
    },
    {
      id: 'd2',
      sourceType: 'GLOSSARY',
      title: 'Isobar',
      content: 'A line connecting points of equal atmospheric pressure on a synoptic weather chart.',
      tags: 'pressure chart meteorology',
    },
  ];

  const hit = retrieveCourseAnswer('What balances Coriolis force in geostrophic wind?', docs);
  assert.equal(hit.matched, true);
  assert.equal(hit.sources[0].title, 'Geostrophic Wind Balance');

  const miss = retrieveCourseAnswer('quantum entanglement superconductors', docs);
  assert.equal(miss.matched, false);
  assert.equal(miss.sources.length, 0);

  const empty = retrieveCourseAnswer('the and of', docs);
  assert.equal(empty.matched, false);
});

test('Simulation URL Allowlist & Security Helpers (Section 11)', () => {
  assert.equal(isAllowedSimulationUrl('https://phet.colorado.edu/sims/html/test.html').valid, true);
  assert.equal(isAllowedSimulationUrl('http://phet.colorado.edu/sims/html/test.html').valid, false);
  assert.equal(isAllowedSimulationUrl('https://untrusted.example.com/sim').valid, false);
  assert.equal(isAllowedSimulationUrl('javascript:alert(1)').valid, false);

  assert.equal(sanitizeSafeHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeSafeHttpUrl('https://example.org/file.pdf'), 'https://example.org/file.pdf');
  assert.equal(sanitizeSafeHttpUrl('/uploads/doc.pdf'), '/uploads/doc.pdf');

  const hash1 = generateCertificateHash();
  const hash2 = generateCertificateHash();
  assert.match(hash1, /^[A-F0-9]{32}$/);
  assert.notEqual(hash1, hash2);
});

test('Issue Resolution — 24-hour minimum readdressal waiting period', () => {
  const nowMs = Date.UTC(2026, 5, 10, 12, 0, 0);
  const twoHoursAgo = new Date(nowMs - 2 * 3600 * 1000).toISOString();
  const exactly24HoursAgo = new Date(nowMs - 24 * 3600 * 1000).toISOString();
  const thirtyHoursAgo = new Date(nowMs - 30 * 3600 * 1000).toISOString();

  const lockedGate = getReaddressalGateInfo(twoHoursAgo, nowMs, READDRESSAL_WAIT_HOURS);
  assert.equal(lockedGate.readdressalUnlocked, false);
  assert.equal(lockedGate.elapsedHours, 2);
  assert.equal(lockedGate.remainingHours, 22);

  // < 24h elapsed with R/N >= m% and Y/N < p% stays WAITING_FOR_RESPONSES
  assert.equal(evaluateIssueResolution(4, 1, 4, 60, 75, lockedGate.elapsedHours, 24), 'WAITING_FOR_RESPONSES');

  // < 24h elapsed with Y/N >= p% STILL resolves immediately
  assert.equal(evaluateIssueResolution(4, 3, 3, 60, 75, lockedGate.elapsedHours, 24), 'RESOLVED');

  // >= 24h elapsed transitions to READDRESSAL_REQUIRED normally
  const exactGate = getReaddressalGateInfo(exactly24HoursAgo, nowMs, READDRESSAL_WAIT_HOURS);
  assert.equal(exactGate.readdressalUnlocked, true);
  assert.equal(exactGate.remainingHours, 0);
  assert.equal(evaluateIssueResolution(4, 1, 4, 60, 75, exactGate.elapsedHours, 24), 'READDRESSAL_REQUIRED');

  const oldGate = getReaddressalGateInfo(thirtyHoursAgo, nowMs, READDRESSAL_WAIT_HOURS);
  assert.equal(oldGate.readdressalUnlocked, true);
  assert.equal(evaluateIssueResolution(5, 2, 4, 60, 80, oldGate.elapsedHours, 24), 'READDRESSAL_REQUIRED');
});

test('Issue Status Breakdown — accurate counts/percentages and zero-issue handling', () => {
  const empty = computeIssueStatusBreakdown([]);
  assert.equal(empty.total, 0);
  assert.equal(empty.ALL.count, 0);
  assert.equal(empty.ALL.percent, 0);
  assert.equal(empty.RESOLVED.percent, 0);
  assert.equal(empty.UNRESOLVED.percent, 0);
  assert.equal(empty.READDRESSAL_REQUIRED.percent, 0);
  assert.equal(empty.OPEN.percent, 0);
  assert.equal(empty.WAITING_FOR_RESPONSES.percent, 0);
  assert.equal(empty.ACTION_TAKEN.percent, 0);

  const sample = computeIssueStatusBreakdown([
    { status: 'RESOLVED', actionCount: 1 },
    { status: 'READDRESSAL_REQUIRED', actionCount: 1 },
    { status: 'WAITING_FOR_RESPONSES', actionCount: 1 },
    { status: 'OPEN', actionCount: 0 },
  ]);
  assert.equal(sample.total, 4);
  assert.equal(sample.ALL.percent, 100);
  assert.equal(sample.RESOLVED.count, 1);
  assert.equal(sample.RESOLVED.percent, 25);
  assert.equal(sample.UNRESOLVED.count, 3);
  assert.equal(sample.UNRESOLVED.percent, 75);
  assert.equal(sample.READDRESSAL_REQUIRED.count, 1);
  assert.equal(sample.OPEN.count, 1);
  assert.equal(sample.WAITING_FOR_RESPONSES.count, 1);
  assert.equal(sample.ACTION_TAKEN.count, 2); // excludes RESOLVED issue
});

test('Competency Mapping — reports exact missing Skills and Qualifications for ineligible candidates', () => {
  const result = evaluateCompetencyEligibility({
    candidateSkills: ['Python'],
    candidateQualifications: ['B.Sc. Physics'],
    requiredSkills: ['Python', 'Doppler Radar', 'Nowcasting'],
    skillsLogic: 'AND',
    requiredQualifications: ['M.Sc. Atmospheric Science', 'Ph.D. Meteorology'],
    qualificationsLogic: 'OR',
  });
  assert.equal(result.eligible, false);
  assert.equal(result.skillsResult.satisfied, false);
  assert.deepEqual(result.skillsResult.missing, ['Doppler Radar', 'Nowcasting']);
  assert.equal(result.qualificationsResult.satisfied, false);
  assert.deepEqual(result.qualificationsResult.missing, ['M.Sc. Atmospheric Science', 'Ph.D. Meteorology']);
});

