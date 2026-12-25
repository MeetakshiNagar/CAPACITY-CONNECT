import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, ExternalLink, Video, User as UserIcon } from 'lucide-react';
import { apiFetch, formatDateTime } from '../lib/api';
import { AlertMessage, EmptyBlock, LoadingBlock, PageHeader } from '../components/SharedUI';

export interface LiveClassItem {
  id: string;
  course_id: string;
  course_code: string;
  course_title: string;
  host_name: string;
  title: string;
  meeting_type: string;
  scheduled_at: string;
  duration_minutes: number;
  platform: string;
  status: string;
  link_url: string | null;
  notes: string;
  sessionState: 'LIVE_NOW' | 'UPCOMING' | 'PAST' | 'CANCELLED';
  canJoin: boolean;
}

const STATE_LABEL: Record<LiveClassItem['sessionState'], string> = {
  LIVE_NOW: 'Live Now',
  UPCOMING: 'Upcoming',
  PAST: 'Completed',
  CANCELLED: 'Cancelled',
};

const STATE_STYLE: Record<LiveClassItem['sessionState'], string> = {
  LIVE_NOW: 'bg-[#FEF2F2] text-[#C05621] border-[#FDBA74]',
  UPCOMING: 'bg-[#E9F0EE] text-[#2F3E46] border-[#CBD5D0]',
  PAST: 'bg-[#F3F4F6] text-[#6B7280] border-[#E5E7EB]',
  CANCELLED: 'bg-[#FEF2F2] text-[#DC2626] border-[#FCA5A5]',
};

export const TraineeLiveClassesPage: React.FC = () => {
  const [items, setItems] = useState<LiveClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [view, setView] = useState<'UPCOMING' | 'PAST'>('UPCOMING');

  useEffect(() => {
    setLoading(true);
    apiFetch<{ meetings: LiveClassItem[] }>('/api/meetings/mine')
      .then((d) => setItems(d.meetings))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load live classes.'))
      .finally(() => setLoading(false));
  }, []);

  const courses = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of items) {
      map.set(m.course_id, `${m.course_code}: ${m.course_title}`);
    }
    return Array.from(map.entries());
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter((m) => {
      if (courseFilter !== 'ALL' && m.course_id !== courseFilter) return false;
      if (view === 'UPCOMING') {
        return m.sessionState === 'LIVE_NOW' || m.sessionState === 'UPCOMING';
      }
      return m.sessionState === 'PAST' || m.sessionState === 'CANCELLED';
    });
  }, [items, courseFilter, view]);

  const liveCount = items.filter((m) => m.sessionState === 'LIVE_NOW').length;
  const upcomingCount = items.filter((m) => m.sessionState === 'LIVE_NOW' || m.sessionState === 'UPCOMING').length;
  const pastCount = items.filter((m) => m.sessionState === 'PAST' || m.sessionState === 'CANCELLED').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live Classes"
        subtitle="Scheduled live sessions, doubt-clearing classes, and external meeting links across all your enrolled courses."
        action={
          <Link
            to="/trainee/enrolled"
            className="rounded-md border border-[#E3E0D8] bg-white px-3.5 py-2 text-xs font-medium text-[#2F3E46] hover:bg-[#F2F0EC]"
          >
            View Enrolled Courses
          </Link>
        }
      />

      {error && <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-lg border border-[#E3E0D8] bg-white p-4">
          <p className="text-xs font-medium text-[#6B7280]">Live Now / Joining Soon</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#C05621]">{liveCount}</p>
        </div>
        <div className="rounded-lg border border-[#E3E0D8] bg-white p-4">
          <p className="text-xs font-medium text-[#6B7280]">Upcoming Sessions</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#2F3E46]">{upcomingCount}</p>
        </div>
        <div className="rounded-lg border border-[#E3E0D8] bg-white p-4">
          <p className="text-xs font-medium text-[#6B7280]">Past & Cancelled</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#52796F]">{pastCount}</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-md border border-[#E3E0D8] bg-white p-1 w-fit">
          <button
            type="button"
            onClick={() => setView('UPCOMING')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors ${
              view === 'UPCOMING' ? 'bg-[#2F3E46] text-white' : 'text-[#6B7280] hover:text-[#2F3E46]'
            }`}
          >
            Upcoming & Live ({upcomingCount})
          </button>
          <button
            type="button"
            onClick={() => setView('PAST')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors ${
              view === 'PAST' ? 'bg-[#2F3E46] text-white' : 'text-[#6B7280] hover:text-[#2F3E46]'
            }`}
          >
            Past & Cancelled ({pastCount})
          </button>
        </div>

        {courses.length > 0 && (
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="rounded-md border border-[#E3E0D8] bg-white px-3 py-1.5 text-xs text-[#1F2937] focus:border-[#2F3E46] focus:outline-none"
          >
            <option value="ALL">All Enrolled Courses</option>
            {courses.map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <LoadingBlock label="Loading live classes…" />
      ) : filtered.length === 0 ? (
        <EmptyBlock
          title={view === 'UPCOMING' ? 'No upcoming live classes' : 'No past sessions yet'}
          description={
            view === 'UPCOMING'
              ? 'When Course Mentors schedule live sessions for your enrolled courses, they will appear here with direct meeting links.'
              : 'Completed and cancelled sessions across your enrolled courses will appear here for reference.'
          }
          action={
            <Link
              to="/trainee/catalogue"
              className="inline-flex rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white hover:bg-[#9C4217]"
            >
              Explore Courses
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((m) => (
            <div
              key={m.id}
              className={`rounded-lg border bg-white p-5 flex flex-col justify-between gap-4 ${
                m.sessionState === 'LIVE_NOW'
                  ? 'border-[#C05621] ring-1 ring-[#C05621]/20'
                  : 'border-[#E3E0D8]'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-num text-xs font-medium text-[#52796F]">
                    {m.course_code} · {m.platform}
                  </span>
                  <span className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${STATE_STYLE[m.sessionState]}`}>
                    {STATE_LABEL[m.sessionState]}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-base font-semibold text-[#1F2937]">{m.title}</h3>
                  <p className="text-xs text-[#6B7280]">{m.course_title}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#4B5563]">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-[#52796F]" />
                    <span className="font-mono-num">{formatDateTime(m.scheduled_at)}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#52796F]" />
                    <span className="font-mono-num">{m.duration_minutes} min · {m.meeting_type.replace('_', ' ')}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 sm:col-span-2">
                    <UserIcon className="h-3.5 w-3.5 text-[#52796F]" />
                    Host: {m.host_name}
                  </span>
                </div>

                {m.notes && (
                  <p className="rounded-md bg-[#F9F8F6] border border-[#E3E0D8] px-3 py-2 text-xs text-[#4B5563] leading-relaxed">
                    {m.notes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E3E0D8]">
                <Link
                  to={`/trainee/course/${m.course_id}`}
                  className="text-xs font-medium text-[#2F3E46] hover:underline"
                >
                  Open Course Workspace
                </Link>
                {m.canJoin && m.link_url ? (
                  <a
                    href={m.link_url}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold text-white transition-colors ${
                      m.sessionState === 'LIVE_NOW'
                        ? 'bg-[#C05621] hover:bg-[#9C4217]'
                        : 'bg-[#2F3E46] hover:bg-[#1F2937]'
                    }`}
                  >
                    <Video className="h-3.5 w-3.5" />
                    Join Class
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span className="text-xs text-[#6B7280]">
                    {m.sessionState === 'CANCELLED' ? 'Session cancelled' : m.sessionState === 'PAST' ? 'Session ended' : 'Meeting link unavailable'}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
