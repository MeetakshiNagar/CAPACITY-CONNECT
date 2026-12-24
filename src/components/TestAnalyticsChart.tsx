import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { apiFetch } from '../lib/api';
import { AlertMessage } from './SharedUI';

interface AnalyticsPayload {
  testTitle: string;
  sufficientData: boolean;
  hasAvgComparison?: boolean;
  hasHighComparison?: boolean;
  reason: string | null;
  cohortSize: number;
  bandPp?: number;
  topPercent?: number;
  meanScore: number | null;
  highScoreCutoff: number | null;
  averageCohortCount: number;
  highScoreCohortCount: number;
  questions: Array<{
    questionNumber: string;
    currentTraineeSec: number;
    averageCohortSec: number | null;
    highScoreCohortSec: number | null;
  }>;
}

export const TestAnalyticsChart: React.FC<{ testId: string }> = ({ testId }) => {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<AnalyticsPayload>(`/api/tests/${testId}/analytics`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load analytics.'));
  }, [testId]);

  if (error) return <AlertMessage kind="error" message={error} />;
  if (!data) return <p className="text-xs text-[#6B7280]">Loading per-question cohort analytics…</p>;

  return (
    <div className="rounded-lg border border-[#E3E0D8] bg-white p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h4 className="font-display text-sm font-semibold text-[#1F2937]">
            Per-Question Time Analysis — {data.testTitle}
          </h4>
          <p className="text-xs text-[#6B7280] font-mono-num">
            Cohort size: {data.cohortSize} · Mean: {data.meanScore ?? '—'}% · Avg Cohort (±{data.bandPp ?? 5} pp): {data.averageCohortCount} · High-Score (Top {data.topPercent ?? 1}% + ties): {data.highScoreCohortCount}
          </p>
        </div>
      </div>

      {!data.sufficientData && data.reason && (
        <AlertMessage kind="warning" message={data.reason} />
      )}

      {data.questions.length > 0 && (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.questions} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E3E0D8" />
              <XAxis dataKey="questionNumber" tick={{ fill: '#6B7280', fontSize: 12 }} />
              <YAxis unit="s" tick={{ fill: '#6B7280', fontSize: 12 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="currentTraineeSec" name="Current Trainee (s)" fill="#C05621" radius={[3, 3, 0, 0]} />
              {data.hasAvgComparison && (
                <Bar dataKey="averageCohortSec" name="Average Cohort (s)" fill="#52796F" radius={[3, 3, 0, 0]} />
              )}
              {data.hasHighComparison && (
                <Bar dataKey="highScoreCohortSec" name="High-Score Cohort (s)" fill="#2F3E46" radius={[3, 3, 0, 0]} />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
