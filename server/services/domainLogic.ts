import crypto from 'node:crypto';

export const READDRESSAL_WAIT_HOURS = 24;

/**
 * Computes whether an issue has elapsed the minimum server-side waiting period
 * from its original created_at timestamp before entering READDRESSAL_REQUIRED.
 */
export function getReaddressalGateInfo(
  createdAtIso: string,
  nowMs: number = Date.now(),
  waitHours: number = READDRESSAL_WAIT_HOURS
): {
  elapsedHours: number;
  remainingHours: number;
  readdressalUnlocked: boolean;
  readdressalEligibleAt: string;
} {
  const createdMs = new Date(createdAtIso).getTime();
  const waitMs = waitHours * 3600 * 1000;
  const elapsedMs = Number.isFinite(createdMs) ? Math.max(0, nowMs - createdMs) : 0;
  const remainingMs = Math.max(0, waitMs - elapsedMs);
  const eligibleAtMs = Number.isFinite(createdMs) ? createdMs + waitMs : nowMs + waitMs;

  return {
    elapsedHours: Math.round((elapsedMs / 3600000) * 10) / 10,
    remainingHours: Math.round((remainingMs / 3600000) * 10) / 10,
    readdressalUnlocked: elapsedMs >= waitMs,
    readdressalEligibleAt: new Date(eligibleAtMs).toISOString(),
  };
}

/**
 * Exact integer/rational Issue Resolution calculation (Section 16 + 24-hour readdressal gate).
 * Avoids floating-point comparisons completely.
 *   N = number of original reporters
 *   Y = number of Yes votes
 *   R = total actual Yes/No responses
 *   p = required Yes percentage (0..100 integer)
 *   m = minimum response percentage (0..100 integer)
 *   elapsedHours = server-computed hours elapsed since original issue creation (defaults to 24 for backward compatibility)
 *   minHoursForReaddressal = minimum hours required before entering READDRESSAL_REQUIRED (default 24)
 */
export function evaluateIssueResolution(
  N: number,
  Y: number,
  R: number,
  p: number,
  m: number,
  elapsedHours: number = READDRESSAL_WAIT_HOURS,
  minHoursForReaddressal: number = READDRESSAL_WAIT_HOURS
): 'RESOLVED' | 'READDRESSAL_REQUIRED' | 'WAITING_FOR_RESPONSES' {
  if (N <= 0) return 'WAITING_FOR_RESPONSES';
  // Rule 1: Y/N >= p%  <=>  Y * 100 >= p * N (resolves immediately even before 24 hours)
  if (Y * 100 >= p * N) {
    return 'RESOLVED';
  }
  // Rule 2: Y/N < p% AND R/N >= m%  <=>  R * 100 >= m * N, ONLY after 24 hours have elapsed
  if (R * 100 >= m * N) {
    if (elapsedHours >= minHoursForReaddressal) {
      return 'READDRESSAL_REQUIRED';
    }
    return 'WAITING_FOR_RESPONSES';
  }
  // Rule 3: Otherwise wait for further responses
  return 'WAITING_FOR_RESPONSES';
}

/**
 * Computes counts and percentages for issue statuses within a reporting scope.
 * Safely returns 0% when total === 0.
 */
export function computeIssueStatusBreakdown(
  issues: Array<{ status: string; actionCount?: number }>
) {
  const total = issues.length;
  const pct = (count: number) => (total > 0 ? Math.round((count / total) * 1000) / 10 : 0);

  const resolved = issues.filter((i) => i.status === 'RESOLVED').length;
  const unresolved = total - resolved;
  const readdressalRequired = issues.filter((i) => i.status === 'READDRESSAL_REQUIRED').length;
  const open = issues.filter((i) => i.status === 'OPEN').length;
  const waitingForResponses = issues.filter((i) => i.status === 'WAITING_FOR_RESPONSES').length;
  const actionTaken = issues.filter((i) => (i.actionCount ?? 0) > 0 && i.status !== 'RESOLVED').length;

  return {
    total,
    ALL: { count: total, percent: total > 0 ? 100 : 0 },
    RESOLVED: { count: resolved, percent: pct(resolved) },
    UNRESOLVED: { count: unresolved, percent: pct(unresolved) },
    READDRESSAL_REQUIRED: { count: readdressalRequired, percent: pct(readdressalRequired) },
    OPEN: { count: open, percent: pct(open) },
    WAITING_FOR_RESPONSES: { count: waitingForResponses, percent: pct(waitingForResponses) },
    ACTION_TAKEN: { count: actionTaken, percent: pct(actionTaken) },
  };
}

/**
 * Volume-only Severity Classification (Section 16).
 * Admin configures x < y < z.
 */
export function classifyIssueSeverity(
  N: number,
  x: number,
  y: number,
  z: number
): 'NORMAL' | 'LOW' | 'MEDIUM' | 'HIGH' {
  if (N <= x) return 'NORMAL';
  if (N <= y) return 'LOW';
  if (N <= z) return 'MEDIUM';
  return 'HIGH';
}

export function getSlaHoursForSeverity(
  severity: 'NORMAL' | 'LOW' | 'MEDIUM' | 'HIGH',
  cfg: { normal_hours: number; low_hours: number; medium_hours: number; high_hours: number }
): number {
  switch (severity) {
    case 'NORMAL':
      return cfg.normal_hours;
    case 'LOW':
      return cfg.low_hours;
    case 'MEDIUM':
      return cfg.medium_hours;
    case 'HIGH':
      return cfg.high_hours;
  }
}

/**
 * Deterministic Competency Mapping evaluation (Section 12).
 * Rule: (Skills group satisfied) AND (Qualifications group satisfied).
 * No ranking, no scoring, no auto-relaxation.
 */
export function evaluateGroupMatch(
  candidateItems: string[],
  requiredItems: string[],
  logic: 'AND' | 'OR'
): { satisfied: boolean; matched: string[]; missing: string[] } {
  const normCandidate = new Set(candidateItems.map((s) => s.trim().toLowerCase()));
  const matched: string[] = [];
  const missing: string[] = [];

  for (const req of requiredItems) {
    const cleaned = req.trim();
    if (!cleaned) continue;
    if (normCandidate.has(cleaned.toLowerCase())) {
      matched.push(cleaned);
    } else {
      missing.push(cleaned);
    }
  }

  if (requiredItems.filter((r) => r.trim().length > 0).length === 0) {
    return { satisfied: true, matched, missing };
  }

  const satisfied = logic === 'OR' ? matched.length > 0 : missing.length === 0;
  return { satisfied, matched, missing };
}

export function evaluateCompetencyEligibility(params: {
  candidateSkills: string[];
  candidateQualifications: string[];
  requiredSkills: string[];
  skillsLogic: 'AND' | 'OR';
  requiredQualifications: string[];
  qualificationsLogic: 'AND' | 'OR';
}): {
  eligible: boolean;
  skillsResult: { satisfied: boolean; matched: string[]; missing: string[] };
  qualificationsResult: { satisfied: boolean; matched: string[]; missing: string[] };
} {
  const skillsResult = evaluateGroupMatch(
    params.candidateSkills,
    params.requiredSkills,
    params.skillsLogic
  );
  const qualificationsResult = evaluateGroupMatch(
    params.candidateQualifications,
    params.requiredQualifications,
    params.qualificationsLogic
  );
  return {
    eligible: skillsResult.satisfied && qualificationsResult.satisfied,
    skillsResult,
    qualificationsResult,
  };
}

/**
 * Per-question assessment time analytics cohorts (Section 10).
 * Average Cohort: scores within ±bandPp percentage points of mean score.
 * High-Score Cohort: top topPercent% of trainees, including all ties at cutoff.
 */
export interface CohortAttemptSummary {
  userId: string;
  scorePercent: number;
  answers: Array<{ questionId: string; orderIndex: number; timeSpentSec: number; isCorrect: boolean }>;
}

export function computeQuestionTimeAnalytics(params: {
  currentUserId: string;
  attempts: CohortAttemptSummary[];
  bandPp: number;
  topPercent: number;
}) {
  const { currentUserId, attempts, bandPp, topPercent } = params;
  const n = attempts.length;
  const current = attempts.find((a) => a.userId === currentUserId);

  if (!current) {
    return {
      sufficientData: false,
      reason: 'No submitted attempt found for the current trainee.',
      cohortSize: n,
      averageCohortCount: 0,
      highScoreCohortCount: 0,
      meanScore: null,
      highScoreCutoff: null,
      questions: [],
    };
  }

  const meanScore = attempts.reduce((acc, a) => acc + a.scorePercent, 0) / n;
  const sortedScores = [...attempts].map((a) => a.scorePercent).sort((a, b) => b - a);
  const topCountBase = Math.max(1, Math.ceil((n * topPercent) / 100));
  const highScoreCutoff = sortedScores[topCountBase - 1];

  const avgCohort = attempts.filter(
    (a) => Math.abs(a.scorePercent - meanScore) <= bandPp + 1e-9
  );
  const highCohort = attempts.filter((a) => a.scorePercent >= highScoreCutoff - 1e-9);

  // Need at least 2 total cohort attempts for meaningful cohort comparison
  const hasAvgComparison = n >= 2 && avgCohort.length > 0;
  const hasHighComparison = n >= 3 && highCohort.length > 0;

  const avgTimeForQ = (cohort: CohortAttemptSummary[], orderIndex: number): number | null => {
    const vals = cohort
      .map((c) => c.answers.find((ans) => ans.orderIndex === orderIndex)?.timeSpentSec)
      .filter((v): v is number => typeof v === 'number');
    if (vals.length === 0) return null;
    return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
  };

  const questions = [...current.answers]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((ans) => ({
      questionNumber: `Q${ans.orderIndex + 1}`,
      orderIndex: ans.orderIndex,
      currentTraineeSec: ans.timeSpentSec,
      isCorrect: ans.isCorrect,
      averageCohortSec: hasAvgComparison ? avgTimeForQ(avgCohort, ans.orderIndex) : null,
      highScoreCohortSec: hasHighComparison ? avgTimeForQ(highCohort, ans.orderIndex) : null,
    }));

  return {
    sufficientData: hasAvgComparison && hasHighComparison,
    hasAvgComparison,
    hasHighComparison,
    reason:
      !hasAvgComparison || !hasHighComparison
        ? 'Insufficient cohort submissions to compute all peer comparison cohorts without inventing data.'
        : null,
    cohortSize: n,
    bandPp,
    topPercent,
    meanScore: Math.round(meanScore * 10) / 10,
    highScoreCutoff: Math.round(highScoreCutoff * 10) / 10,
    averageCohortCount: avgCohort.length,
    highScoreCohortCount: highCohort.length,
    questions,
  };
}

/**
 * Local deterministic TF-IDF + keyword retrieval for Course-Specific Chatbot (Section 19).
 * Zero external AI APIs, LLMs, or API keys.
 */
const STOP_WORDS = new Set([
  'the', 'is', 'in', 'at', 'of', 'on', 'and', 'a', 'an', 'to', 'for', 'with', 'as', 'by',
  'from', 'that', 'this', 'what', 'how', 'why', 'when', 'where', 'are', 'be', 'it', 'or',
  'can', 'do', 'does', 'about', 'me', 'my', 'explain', 'tell', 'give', 'please', 'which',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

export interface ChatbotDoc {
  id: string;
  sourceType: string;
  title: string;
  content: string;
  tags: string;
}

export function retrieveCourseAnswer(query: string, docs: ChatbotDoc[]): {
  matched: boolean;
  answer: string;
  sources: Array<{ title: string; sourceType: string; score: number }>;
} {
  const qTokens = tokenize(query);
  if (qTokens.length === 0 || docs.length === 0) {
    return {
      matched: false,
      answer:
        'Please ask a specific question about this course’s modules, notes, FAQs, or glossary terms.',
      sources: [],
    };
  }

  const docTokenLists = docs.map((d) => tokenize(`${d.title} ${d.tags} ${d.content}`));
  const N = docs.length;

  // Document frequency
  const df = new Map<string, number>();
  for (const tokens of docTokenLists) {
    const uniq = new Set(tokens);
    for (const t of uniq) {
      df.set(t, (df.get(t) ?? 0) + 1);
    }
  }

  const scored = docs
    .map((doc, idx) => {
      const tokens = docTokenLists[idx];
      if (tokens.length === 0) return { doc, score: 0 };
      const tf = new Map<string, number>();
      for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);

      let score = 0;
      const titleLower = doc.title.toLowerCase();
      for (const qt of qTokens) {
        const freq = tf.get(qt) ?? 0;
        if (freq > 0) {
          const idf = Math.log((N + 1) / ((df.get(qt) ?? 0) + 1)) + 1;
          score += (freq / Math.sqrt(tokens.length)) * idf;
        }
        // Boost direct title or tag substring hits
        if (titleLower.includes(qt)) score += 0.85;
        if (doc.tags.toLowerCase().includes(qt)) score += 0.4;
      }
      return { doc, score: Math.round(score * 1000) / 1000 };
    })
    .filter((x) => x.score > 0.15)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  if (scored.length === 0) {
    return {
      matched: false,
      answer:
        'No matching entry was found in this course’s modules, notes, FAQs, or glossary. Try keywords from the syllabus or check the course study materials.',
      sources: [],
    };
  }

  const best = scored[0].doc;
  const supplemental = scored
    .slice(1)
    .filter((s) => s.score >= scored[0].score * 0.45)
    .map((s) => `\n\nRelated (${s.doc.sourceType}): ${s.doc.title} — ${s.doc.content.slice(0, 220)}${s.doc.content.length > 220 ? '…' : ''}`)
    .join('');

  return {
    matched: true,
    answer: `${best.title}\n\n${best.content}${supplemental}`,
    sources: scored.map((s) => ({
      title: s.doc.title,
      sourceType: s.doc.sourceType,
      score: s.score,
    })),
  };
}

/**
 * Simulation HTTPS allowlist validator (Section 11).
 */
export function getSimulationAllowlist(): string[] {
  const raw =
    process.env.SIMULATION_ALLOWLIST ||
    'https://phet.colorado.edu,https://www.desmos.com,https://earth.nullschool.net,https://windy.com';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      try {
        return new URL(s).origin;
      } catch {
        return '';
      }
    })
    .filter(Boolean);
}

export function isAllowedSimulationUrl(rawUrl: string): { valid: boolean; reason?: string; origin?: string } {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') {
      return { valid: false, reason: 'Only HTTPS simulation URLs are permitted.' };
    }
    const allowlist = getSimulationAllowlist();
    if (!allowlist.includes(parsed.origin)) {
      return {
        valid: false,
        reason: `Origin ${parsed.origin} is not in the permitted simulation allowlist.`,
      };
    }
    return { valid: true, origin: parsed.origin };
  } catch {
    return { valid: false, reason: 'Invalid URL format.' };
  }
}

export function generateCertificateHash(): string {
  return crypto.randomBytes(16).toString('hex').toUpperCase();
}

export function sanitizeSafeHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}
