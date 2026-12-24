import React, { useEffect, useRef, useState } from 'react';
import { Clock, CheckCircle2, XCircle, WifiOff } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { queueSubmissionOffline } from '../lib/offlineDb';
import { AlertMessage } from './SharedUI';

interface Question {
  id: string;
  prompt: string;
  options: string[];
  marks: number;
  orderIndex: number;
}

interface StartPayload {
  attemptToken: string;
  assessmentVersionId: string;
  versionNumber: number;
  expiresAt: string | null;
  title: string;
  description: string;
  totalMarks: number;
  timeLimitMin: number | null;
  questions: Question[];
}

export const AssessmentRunnerModal: React.FC<{
  type: 'EXERCISE' | 'TEST';
  id: string;
  courseId: string;
  onClose: () => void;
  onCompleted: () => void;
}> = ({ type, id, courseId, onClose, onCompleted }) => {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<StartPayload | null>(null);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [timeSpent, setTimeSpent] = useState<Record<string, number>>({});
  const [activeIdx, setActiveIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [queuedMsg, setQueuedMsg] = useState('');
  const [result, setResult] = useState<{
    scoreMarks: number;
    totalMarks: number;
    scorePercent: number;
    passed: boolean;
    isLate: boolean;
    feedback: Array<{
      questionId: string;
      prompt: string;
      selectedOptionIndex: number | null;
      correctOptionIndex: number;
      isCorrect: boolean;
      explanation: string;
    }>;
  } | null>(null);

  const submittedRef = useRef(false);

  useEffect(() => {
    apiFetch<StartPayload>(`/api/assessments/${type}/${id}/start`, { method: 'POST' })
      .then((data) => {
        setSession(data);
        if (type === 'TEST' && data.expiresAt) {
          const left = Math.max(0, Math.floor((new Date(data.expiresAt).getTime() - Date.now()) / 1000));
          setRemainingSec(left);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to start assessment.'))
      .finally(() => setLoading(false));
  }, [type, id]);

  // Per-question time tracker (only increments active question)
  useEffect(() => {
    if (!session || result || queuedMsg) return;
    const activeQ = session.questions[activeIdx];
    if (!activeQ) return;
    const interval = setInterval(() => {
      setTimeSpent((prev) => ({ ...prev, [activeQ.id]: (prev[activeQ.id] || 0) + 1 }));
    }, 1000);
    return () => clearInterval(interval);
  }, [session, activeIdx, result, queuedMsg]);

  const handleSubmit = async (auto = false) => {
    if (!session || submittedRef.current || submitting) return;

    if (type === 'EXERCISE' && !auto) {
      const missing = session.questions.some((q) => selected[q.id] === undefined);
      if (missing) {
        setError('Please answer every question before submitting this exercise.');
        return;
      }
    }

    submittedRef.current = true;
    setSubmitting(true);
    setError('');

    const payloadAnswers = session.questions.map((q) => ({
      questionId: q.id,
      selectedOptionIndex: selected[q.id] !== undefined ? selected[q.id] : null,
      timeSpentSec: timeSpent[q.id] || 1,
    }));

    try {
      const res = await apiFetch<NonNullable<typeof result>>(`/api/assessments/${type}/${id}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          attemptToken: session.attemptToken,
          assessmentVersionId: session.assessmentVersionId,
          answers: payloadAnswers,
        }),
      });
      setResult(res);
      onCompleted();
    } catch (err) {
      submittedRef.current = false;
      if (err instanceof ApiError && err.status === 409) {
        setError(err.message);
      } else if (!navigator.onLine) {
        await queueSubmissionOffline({
          id: session.attemptToken,
          assessmentType: type,
          assessmentId: id,
          assessmentTitle: session.title,
          courseId,
          attemptToken: session.attemptToken,
          assessmentVersionId: session.assessmentVersionId,
          answers: payloadAnswers,
          queuedAt: new Date().toISOString(),
          state: 'QUEUED',
        });
        setQueuedMsg('You are offline. Your answers were queued in IndexedDB with your server attempt token and will sync once connectivity returns.');
      } else {
        setError(err instanceof Error ? err.message : 'Submission failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Countdown timer for timed TEST with auto-submit on expiry
  useEffect(() => {
    if (type !== 'TEST' || remainingSec === null || result || queuedMsg) return;
    if (remainingSec <= 0) {
      handleSubmit(true);
      return;
    }
    const t = setTimeout(() => setRemainingSec((s) => (s !== null ? Math.max(0, s - 1) : null)), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSec, type, result, queuedMsg]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#F9F8F6] flex flex-col overflow-hidden">
      {/* Minimal Distraction-Free Header */}
      <div className="flex h-16 items-center justify-between border-b border-[#E3E0D8] bg-white px-6 shrink-0">
        <div className="min-w-0">
          <p className="text-xs text-[#6B7280]">{type === 'TEST' ? 'Timed Full-Screen Assessment' : 'One-Attempt Practice Exercise'}</p>
          <h2 className="truncate font-display text-base font-semibold text-[#1F2937]">{session?.title || 'Loading…'}</h2>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          {type === 'TEST' && remainingSec !== null && !result && !queuedMsg && (
            <div className={`inline-flex items-center gap-1.5 font-mono-num text-sm font-semibold ${remainingSec < 60 ? 'text-[#DC2626]' : 'text-[#2F3E46]'}`}>
              <Clock className="h-4 w-4" />
              {formatTimer(remainingSec)}
            </div>
          )}
          <button
            onClick={onClose}
            className="rounded-md border border-[#E3E0D8] px-3 py-1.5 text-xs font-medium text-[#2F3E46] hover:bg-[#F2F0EC]"
          >
            {result || queuedMsg ? 'Close' : 'Exit Window'}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-3xl">
          {error && (
            <div className="mb-4">
              <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />
            </div>
          )}

          {loading ? (
            <div className="rounded-lg border border-[#E3E0D8] bg-white p-10 text-center text-sm text-[#6B7280]">
              Preparing assessment version and server attempt token…
            </div>
          ) : queuedMsg ? (
            <div className="rounded-lg border border-[#D97706]/40 bg-white p-8 text-center space-y-3">
              <WifiOff className="mx-auto h-6 w-6 text-[#D97706]" />
              <h3 className="font-display text-lg font-semibold text-[#1F2937]">Submission Queued Offline</h3>
              <p className="text-sm text-[#6B7280]">{queuedMsg}</p>
            </div>
          ) : result ? (
            <div className="space-y-6">
              <div className="rounded-lg border border-[#E3E0D8] bg-white p-6">
                <p className="text-xs text-[#6B7280]">Submission Recorded · Single Attempt Preserved</p>
                <div className="mt-2 flex flex-wrap items-baseline gap-4">
                  <span className="font-mono-num text-3xl font-bold text-[#2F3E46]">
                    {result.scoreMarks} / {result.totalMarks} ({result.scorePercent}%)
                  </span>
                  <span className={`text-sm font-semibold ${result.passed ? 'text-[#52796F]' : 'text-[#DC2626]'}`}>
                    {type === 'EXERCISE' ? 'Completed' : result.passed ? 'Passed Gate Criteria' : 'Below Gate Criteria'}
                  </span>
                  {result.isLate && <span className="text-xs font-medium text-[#D97706]">Late Submission</span>}
                </div>
              </div>

              <div className="space-y-4">
                {result.feedback.map((f, idx) => (
                  <div key={f.questionId} className="rounded-lg border border-[#E3E0D8] bg-white p-5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium text-[#1F2937]">
                        {idx + 1}. {f.prompt}
                      </p>
                      {f.isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 text-[#52796F] shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 text-[#DC2626] shrink-0" />
                      )}
                    </div>
                    <p className="mt-2 text-xs text-[#6B7280]">
                      Your choice: {f.selectedOptionIndex === null ? 'Unanswered' : `Option ${f.selectedOptionIndex + 1}`} · Correct: Option {f.correctOptionIndex + 1}
                    </p>
                    {f.explanation && <p className="mt-2 text-xs text-[#2F3E46]">{f.explanation}</p>}
                  </div>
                ))}
              </div>
            </div>
          ) : session ? (
            <div className="space-y-6">
              {/* Question selector strip */}
              <div className="flex flex-wrap items-center gap-2">
                {session.questions.map((q, idx) => {
                  const answered = selected[q.id] !== undefined;
                  return (
                    <button
                      key={q.id}
                      onClick={() => setActiveIdx(idx)}
                      className={`h-9 w-9 rounded-md border font-mono-num text-xs font-medium transition-colors ${
                        activeIdx === idx
                          ? 'border-[#2F3E46] bg-[#2F3E46] text-white'
                          : answered
                          ? 'border-[#52796F] bg-[#E9F0EE] text-[#2F3E46]'
                          : 'border-[#E3E0D8] bg-white text-[#6B7280]'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
                <span className="ml-auto text-xs text-[#6B7280] font-mono-num">
                  v{session.versionNumber} · {Object.keys(selected).length}/{session.questions.length} answered
                </span>
              </div>

              {session.questions[activeIdx] && (() => {
                const q = session.questions[activeIdx];
                return (
                  <div className="rounded-lg border border-[#E3E0D8] bg-white p-7">
                    <p className="text-xs text-[#6B7280] font-mono-num">
                      Question {activeIdx + 1} of {session.questions.length} · {q.marks} marks
                    </p>
                    <h3 className="mt-2 font-display text-lg font-medium text-[#1F2937] leading-snug">{q.prompt}</h3>
                    <div className="mt-5 space-y-2.5">
                      {q.options.map((opt, oi) => {
                        const isPicked = selected[q.id] === oi;
                        return (
                          <label
                            key={oi}
                            className={`flex items-center gap-3 rounded-md border px-4 py-3 text-sm cursor-pointer transition-colors ${
                              isPicked
                                ? 'border-[#C05621] bg-[#C05621]/5 text-[#1F2937]'
                                : 'border-[#E3E0D8] bg-white hover:bg-[#F9F8F6] text-[#1F2937]'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`q_${q.id}`}
                              checked={isPicked}
                              onChange={() => setSelected((prev) => ({ ...prev, [q.id]: oi }))}
                              className="accent-[#C05621]"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>

                    <div className="mt-7 flex items-center justify-between border-t border-[#E3E0D8] pt-4">
                      <button
                        disabled={activeIdx === 0}
                        onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                        className="rounded-md border border-[#E3E0D8] px-4 py-2 text-xs font-medium text-[#2F3E46] disabled:opacity-40"
                      >
                        Previous
                      </button>

                      {activeIdx < session.questions.length - 1 ? (
                        <button
                          onClick={() => setActiveIdx((i) => i + 1)}
                          className="rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#243036]"
                        >
                          Next Question
                        </button>
                      ) : (
                        <button
                          disabled={submitting}
                          onClick={() => handleSubmit(false)}
                          className="rounded-md bg-[#C05621] px-5 py-2 text-xs font-medium text-white hover:bg-[#9C4217] disabled:opacity-60"
                        >
                          {submitting ? 'Submitting…' : 'Submit Final Answers'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
