import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Download,
  PlayCircle,
  CheckCircle2,
  BookOpen,
  AlertTriangle,
  WifiOff,
  RefreshCw,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import { apiFetch, ApiError, formatDate, formatDateTime } from '../lib/api';
import {
  listOfflineBundles,
  listQueuedSubmissions,
  removeQueuedSubmission,
  saveCourseBundleOffline,
  updateQueuedSubmissionState,
  type CachedCourseBundle,
  type QueuedSubmission,
} from '../lib/offlineDb';
import { AlertMessage, EmptyBlock, LoadingBlock, Modal, PageHeader, ResilientImage } from '../components/SharedUI';
import { SimulationCard } from '../components/InteractiveSimulations';
import { CourseChatbotDrawer } from '../components/CourseChatbotDrawer';
import { AssessmentRunnerModal } from '../components/AssessmentRunnerModal';
import { TestAnalyticsChart } from '../components/TestAnalyticsChart';
import { useAuth } from '../context/AuthContext';

export const TraineeDashboardPage: React.FC = () => {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<Record<string, unknown>>('/api/trainee/dashboard')
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Unable to load dashboard.'));
  }, []);

  if (error) return <AlertMessage kind="error" message={error} />;
  if (!data) return <LoadingBlock />;

  const enrolled = (data.enrolledCourses as Array<Record<string, unknown>>) || [];
  const deadlines = (data.upcomingDeadlines as Array<Record<string, unknown>>) || [];
  const announcements = (data.recentAnnouncements as Array<Record<string, unknown>>) || [];
  const opportunities = (data.relevantOpportunities as Array<Record<string, unknown>>) || [];
  const recent = (data.recentMaterials as Array<Record<string, unknown>>) || [];
  const certCount = Number(data.certificatesCount || 0);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Trainee Dashboard"
        subtitle="Track enrolled courses, learning progress, deadlines, announcements, and relevant opportunities."
        action={
          <Link to="/trainee/catalogue" className="inline-flex rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white hover:bg-[#9C4217]">
            Browse Available Courses
          </Link>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-[#E3E0D8] bg-white p-5">
          <p className="text-xs text-[#6B7280]">Enrolled Courses</p>
          <p className="mt-1 font-mono-num text-2xl font-semibold text-[#2F3E46]">{enrolled.length}</p>
        </div>
        <div className="rounded-lg border border-[#E3E0D8] bg-white p-5">
          <p className="text-xs text-[#6B7280]">Upcoming Deadlines</p>
          <p className="mt-1 font-mono-num text-2xl font-semibold text-[#C05621]">{deadlines.length}</p>
        </div>
        <div className="rounded-lg border border-[#E3E0D8] bg-white p-5">
          <p className="text-xs text-[#6B7280]">Recent Announcements</p>
          <p className="mt-1 font-mono-num text-2xl font-semibold text-[#2F3E46]">{announcements.length}</p>
        </div>
        <div className="rounded-lg border border-[#E3E0D8] bg-white p-5">
          <p className="text-xs text-[#6B7280]">Certificates Earned</p>
          <p className="mt-1 font-mono-num text-2xl font-semibold text-[#52796F]">{certCount}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <section>
            <h2 className="mb-3 font-display text-base font-semibold text-[#1F2937]">Learning Progress</h2>
            {enrolled.length === 0 ? (
              <EmptyBlock title="No enrolled courses yet" description="Browse Available Courses to enroll immediately." />
            ) : (
              <div className="space-y-3">
                {enrolled.map((c) => {
                  const total = Number(c.total_modules || 0);
                  const done = Number(c.completed_modules || 0);
                  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                  return (
                    <Link
                      key={String(c.id)}
                      to={`/trainee/course/${String(c.id)}`}
                      className="block rounded-lg border border-[#E3E0D8] bg-white p-5 hover:border-[#2F3E46] transition-colors"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-mono-num text-xs text-[#6B7280]">
                            {String(c.code)} · {String(c.category)} {c.status === 'ARCHIVED' ? '· Archived (Retained Access)' : ''}
                          </p>
                          <h3 className="mt-1 font-display text-base font-semibold text-[#1F2937]">{String(c.title)}</h3>
                        </div>
                        <span className="font-mono-num text-sm font-semibold text-[#2F3E46]">{pct}%</span>
                      </div>
                      <div className="mt-3 h-2 w-full rounded bg-[#F2F0EC] overflow-hidden">
                        <div className="h-full bg-[#52796F]" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="mt-2 text-xs text-[#6B7280] tabular-nums">{done} of {total} published modules completed</p>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-3 font-display text-base font-semibold text-[#1F2937]">Recently Accessed Material</h2>
            <div className="rounded-lg border border-[#E3E0D8] bg-white divide-y divide-[#E3E0D8]">
              {recent.length === 0 ? (
                <p className="p-5 text-sm text-[#6B7280]">Open a video or complete an exercise inside a course to see recent items here.</p>
              ) : (
                recent.map((r, i) => (
                  <Link key={i} to={`/trainee/course/${String(r.course_id)}`} className="flex items-center justify-between gap-3 p-4 hover:bg-[#F9F8F6] text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#1F2937]">{String(r.title || r.item_id)}</p>
                      <p className="text-xs text-[#6B7280]">{String(r.course_code)} · {String(r.item_type)}</p>
                    </div>
                    <span className="font-mono-num text-xs text-[#6B7280] shrink-0">{formatDate(String(r.completed_at))}</span>
                  </Link>
                ))
              )}
            </div>
          </section>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <section>
            <h2 className="mb-3 font-display text-base font-semibold text-[#1F2937]">Upcoming Assessment Deadlines</h2>
            <div className="rounded-lg border border-[#E3E0D8] bg-white divide-y divide-[#E3E0D8]">
              {deadlines.length === 0 ? (
                <p className="p-5 text-sm text-[#6B7280]">No pending assessment deadlines.</p>
              ) : (
                deadlines.map((d) => (
                  <Link key={String(d.id)} to={`/trainee/course/${String(d.course_id)}`} className="block p-4 hover:bg-[#F9F8F6]">
                    <p className="text-xs text-[#6B7280]">{String(d.course_code)} · {String(d.kind)}</p>
                    <p className="mt-0.5 text-sm font-medium text-[#1F2937]">{String(d.title)}</p>
                    <p className="mt-1 font-mono-num text-xs text-[#C05621]">Due {formatDateTime(String(d.deadline_at))}</p>
                  </Link>
                ))
              )}
            </div>
          </section>

          <section>
            <h2 className="mb-3 font-display text-base font-semibold text-[#1F2937]">Recent Announcements</h2>
            <div className="rounded-lg border border-[#E3E0D8] bg-white divide-y divide-[#E3E0D8]">
              {announcements.length === 0 ? (
                <p className="p-5 text-sm text-[#6B7280]">No course announcements yet.</p>
              ) : (
                announcements.map((a) => (
                  <div key={String(a.id)} className="p-4">
                    <p className="text-xs text-[#6B7280]">{String(a.course_code)} · {formatDate(String(a.created_at))}</p>
                    <p className="mt-0.5 text-sm font-medium text-[#1F2937]">{String(a.title)}</p>
                    <p className="mt-1 text-xs text-[#6B7280] leading-relaxed">{String(a.body)}</p>
                  </div>
                ))
              )}
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#1F2937]">Relevant Opportunities</h2>
              <Link to="/trainee/opportunities" className="text-xs font-medium text-[#C05621] hover:underline">View all</Link>
            </div>
            <div className="rounded-lg border border-[#E3E0D8] bg-white divide-y divide-[#E3E0D8]">
              {opportunities.map((o) => (
                <Link key={String(o.id)} to="/trainee/opportunities" className="block p-4 hover:bg-[#F9F8F6]">
                  <p className="text-xs text-[#6B7280]">{String(o.category)} · {String(o.organization)}</p>
                  <p className="mt-0.5 text-sm font-medium text-[#1F2937]">{String(o.title)}</p>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

// EXACTLY THREE FILTERS: All | Enrolled | Not Enrolled (Section 6)
// Enrolled courses remain visible with an Enrolled indication!
export const AvailableCoursesPage: React.FC = () => {
  const [filter, setFilter] = useState<'ALL' | 'ENROLLED' | 'NOT_ENROLLED'>('ALL');
  const [courses, setCourses] = useState<Array<Record<string, unknown>>>([]);
  const [counts, setCounts] = useState({ all: 0, enrolled: 0, notEnrolled: 0 });
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = async (f: typeof filter) => {
    setLoading(true);
    try {
      const res = await apiFetch<{ courses: Array<Record<string, unknown>>; counts: typeof counts }>(
        `/api/courses/catalogue?filter=${f}`
      );
      setCourses(res.courses);
      setCounts(res.counts);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load catalogue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(filter);
  }, [filter]);

  const enroll = async (courseId: string) => {
    setError('');
    setFeedback('');
    try {
      await apiFetch(`/api/courses/${courseId}/enroll`, { method: 'POST' });
      setFeedback('Enrolled immediately. Course is now available in your Enrolled Courses workspace.');
      load(filter);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enrollment failed.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Available Courses"
        subtitle="Every published, non-archived course. Enrolled courses stay visible here with an Enrolled indicator."
      />

      {error && <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />}
      {feedback && <AlertMessage kind="success" message={feedback} onDismiss={() => setFeedback('')} />}

      <div className="inline-flex items-center gap-1 rounded-md border border-[#E3E0D8] bg-white p-1">
        {(
          [
            ['ALL', `All (${counts.all})`],
            ['ENROLLED', `Enrolled (${counts.enrolled})`],
            ['NOT_ENROLLED', `Not Enrolled (${counts.notEnrolled})`],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            onClick={() => setFilter(val)}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              filter === val ? 'bg-[#2F3E46] text-white' : 'text-[#6B7280] hover:text-[#1F2937]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingBlock />
      ) : courses.length === 0 ? (
        <EmptyBlock title="No courses match this filter" description="Switch filters to see other published courses." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {courses.map((c) => {
            const isEnrolled = Boolean(c.isEnrolled);
            return (
              <div key={String(c.id)} className="overflow-hidden rounded-lg border border-[#E3E0D8] bg-white flex flex-col">
                <div className="h-44 overflow-hidden bg-[#E9F0EE]">
                  <ResilientImage src={String(c.banner_url || '')} alt={String(c.title)} className="h-full w-full object-cover" fallbackLabel={String(c.code)} />
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono-num text-[#6B7280]">{String(c.code)} · {String(c.category)} · {String(c.difficulty)}</span>
                    {isEnrolled && <span className="font-semibold text-[#52796F]">Enrolled</span>}
                  </div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-[#1F2937]">{String(c.title)}</h3>
                  <p className="mt-2 text-sm text-[#6B7280] leading-relaxed flex-1">{String(c.description)}</p>
                  <p className="mt-3 text-xs text-[#6B7280] tabular-nums">
                    {Number(c.module_count || 0)} published modules · Gate pass: {Number(c.gate_passing_percent || 60)}% · Cert: {String(c.certificate_mode)}
                  </p>
                  <div className="mt-5 flex items-center gap-3 border-t border-[#E3E0D8] pt-4">
                    {isEnrolled ? (
                      <Link
                        to={`/trainee/course/${String(c.id)}`}
                        className="rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#243036]"
                      >
                        Open Learning Workspace
                      </Link>
                    ) : (
                      <>
                        <button
                          onClick={() => enroll(String(c.id))}
                          className="rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white hover:bg-[#9C4217]"
                        >
                          Enroll Immediately
                        </button>
                        <Link
                          to={`/courses/${String(c.id)}`}
                          className="text-xs font-medium text-[#2F3E46] hover:underline"
                        >
                          Public Details
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const EnrolledCoursesPage: React.FC = () => {
  const [courses, setCourses] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ courses: Array<Record<string, unknown>> }>('/api/courses/enrolled')
      .then((d) => setCourses(d.courses))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader title="Enrolled Courses" subtitle="Access your active courses and retained archived cohorts." />
      {loading ? (
        <LoadingBlock />
      ) : courses.length === 0 ? (
        <EmptyBlock
          title="No courses enrolled"
          description="Explore Available Courses to join immediately without waiting for approval."
          action={
            <Link to="/trainee/catalogue" className="inline-flex rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">
              Browse Available Courses
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {courses.map((c) => {
            const total = Number(c.total_modules || 0);
            const done = Number(c.completed_modules || 0);
            const pct = total > 0 ? Math.round((done / total) * 100) : 0;
            return (
              <div key={String(c.id)} className="rounded-lg border border-[#E3E0D8] bg-white p-6">
                <p className="font-mono-num text-xs text-[#6B7280]">
                  {String(c.code)} · {String(c.status)} · Enrolled {formatDate(String(c.enrolled_at))}
                </p>
                <h3 className="mt-2 font-display text-lg font-semibold text-[#1F2937]">{String(c.title)}</h3>
                <p className="mt-1.5 text-sm text-[#6B7280] line-clamp-2">{String(c.description)}</p>
                <div className="mt-4 h-2 rounded bg-[#F2F0EC] overflow-hidden">
                  <div className="h-full bg-[#52796F]" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-[#6B7280]">
                  <span className="tabular-nums">{done}/{total} modules complete ({pct}%)</span>
                  <Link to={`/trainee/course/${String(c.id)}`} className="font-medium text-[#C05621] hover:underline">
                    Enter Workspace →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// Public / Enrolled Course Workspace Page
export const CourseWorkspacePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [announcements, setAnnouncements] = useState<Array<Record<string, unknown>>>([]);
  const [meetings, setMeetings] = useState<Array<Record<string, unknown>>>([]);
  const [tab, setTab] = useState<'curriculum' | 'simulations' | 'optional' | 'comms'>('curriculum');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [runner, setRunner] = useState<{ type: 'EXERCISE' | 'TEST'; id: string } | null>(null);
  const [analyticsTestId, setAnalyticsTestId] = useState<string | null>(null);
  const [issueTarget, setIssueTarget] = useState<{ contentType: string; contentId: string; contentTitle: string } | null>(null);
  const [issueCategory, setIssueCategory] = useState('Misinformation');
  const [issueComment, setIssueComment] = useState('');

  const load = async () => {
    if (!id) return;
    try {
      const res = await apiFetch<Record<string, unknown>>(`/api/courses/${id}/details`);
      setData(res);
      if (res.accessLevel !== 'PUBLIC_ONLY') {
        apiFetch<{ announcements: Array<Record<string, unknown>> }>(`/api/courses/${id}/announcements`).then((a) => setAnnouncements(a.announcements)).catch(() => {});
        apiFetch<{ meetings: Array<Record<string, unknown>> }>(`/api/courses/${id}/meetings`).then((m) => setMeetings(m.meetings)).catch(() => {});
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load course.');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleOpenVideo = async (videoId: string, url: string) => {
    try {
      await apiFetch(`/api/videos/${videoId}/open`, { method: 'POST' });
      setNotice('Video opened and marked complete immediately (no watch-time tracking).');
      load();
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to mark video open.');
    }
  };

  const handleCacheOffline = async () => {
    if (!id) return;
    try {
      const bundle = await apiFetch<{
        cachedAt: string;
        course: Record<string, unknown>;
        modules: Array<Record<string, unknown>>;
        chatbotDocs: CachedCourseBundle['chatbotDocs'];
      }>(`/api/courses/${id}/offline-bundle`);
      await saveCourseBundleOffline({ courseId: id, ...bundle });
      setNotice('Authorized syllabus, study notes, and assistant docs cached to IndexedDB for offline access.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Offline caching failed.');
    }
  };

  const handleEnrollPublic = async () => {
    if (!id) return;
    try {
      await apiFetch(`/api/courses/${id}/enroll`, { method: 'POST' });
      setNotice('Enrolled immediately! Full workspace unlocked.');
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enrollment failed.');
    }
  };

  const submitIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !issueTarget) return;
    setError('');
    try {
      await apiFetch('/api/issues/report', {
        method: 'POST',
        body: JSON.stringify({
          courseId: id,
          contentType: issueTarget.contentType,
          contentId: issueTarget.contentId,
          contentTitle: issueTarget.contentTitle,
          category: issueCategory,
          comment: issueComment,
        }),
      });
      setNotice('Issue report recorded and aggregated by content item and category.');
      setIssueTarget(null);
      setIssueComment('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to report issue.');
    }
  };

  if (error && !data) return <AlertMessage kind="error" message={error} />;
  if (!data) return <LoadingBlock />;

  const course = data.course as Record<string, unknown>;
  const accessLevel = String(data.accessLevel);
  const modules = (data.modules as Array<Record<string, unknown>>) || [];
  const simulations = (data.simulations as Array<Record<string, unknown>>) || [];
  const optionalMaterials = (data.optionalMaterials as Array<Record<string, unknown>>) || [];

  return (
    <div className="space-y-6 pb-20">
      <div className="overflow-hidden rounded-lg border border-[#E3E0D8] bg-white">
        <div className="h-52 overflow-hidden bg-[#E9F0EE]">
          <ResilientImage src={String(course.banner_url || '')} alt={String(course.title)} className="h-full w-full object-cover" fallbackLabel={String(course.code)} />
        </div>
        <div className="p-6">
          <p className="font-mono-num text-xs text-[#6B7280]">
            {String(course.code)} · {String(course.category)} · {String(course.difficulty)} · {String(course.status)} · Gate Pass: {Number(course.gate_passing_percent)}%
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold text-[#2F3E46]">{String(course.title)}</h1>
          <p className="mt-2 text-sm text-[#6B7280] leading-relaxed max-w-3xl">{String(course.description)}</p>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#6B7280] border-t border-[#E3E0D8] pt-4">
            <div><strong className="text-[#1F2937]">Learning Objectives:</strong> {String(course.objectives)}</div>
            <div><strong className="text-[#1F2937]">Prerequisites:</strong> {String(course.prerequisites)}</div>
          </div>

          {accessLevel === 'PUBLIC_ONLY' ? (
            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#E3E0D8] pt-4">
              {user?.role === 'TRAINEE' && course.status === 'PUBLISHED' ? (
                <button onClick={handleEnrollPublic} className="rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white hover:bg-[#9C4217]">
                  Enroll Immediately to Access Workspace
                </button>
              ) : (
                <span className="text-xs text-[#6B7280]">
                  Public details only. Internal modules, videos, assessments, and simulations require Trainee enrollment.
                </span>
              )}
            </div>
          ) : (
            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#E3E0D8] pt-4">
              {accessLevel === 'ENROLLED_TRAINEE' && (
                <button onClick={handleCacheOffline} className="inline-flex items-center gap-1.5 rounded-md border border-[#E3E0D8] px-3.5 py-2 text-xs font-medium text-[#2F3E46] hover:bg-[#F2F0EC]">
                  <WifiOff className="h-3.5 w-3.5" />
                  Save Notes for Offline Access
                </button>
              )}
              {Boolean(data.courseCompleted) && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52796F]">
                  <CheckCircle2 className="h-4 w-4" />
                  All published modules completed
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {error && <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />}
      {notice && <AlertMessage kind="success" message={notice} onDismiss={() => setNotice('')} />}

      {accessLevel !== 'PUBLIC_ONLY' && (
        <>
          <div className="inline-flex flex-wrap items-center gap-1 rounded-md border border-[#E3E0D8] bg-white p-1">
            {(
              [
                ['curriculum', `Required Modules (${modules.length})`],
                ['simulations', `Simulations (${simulations.length})`],
                ['optional', `Optional Materials (${optionalMaterials.length})`],
                ['comms', `Live Classes & Announcements`],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                  tab === t ? 'bg-[#2F3E46] text-white' : 'text-[#6B7280] hover:text-[#1F2937]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'curriculum' && (
            <div className="space-y-5">
              {modules.length === 0 ? (
                <EmptyBlock title="No published modules yet" description="Modules become visible once the Course Mentor explicitly publishes them." />
              ) : (
                modules.map((m) => {
                  const videos = (m.videos as Array<Record<string, unknown>>) || [];
                  const mats = (m.studyMaterials as Array<Record<string, unknown>>) || [];
                  const exs = (m.exercises as Array<Record<string, unknown>>) || [];
                  const tests = (m.tests as Array<Record<string, unknown>>) || [];

                  return (
                    <div key={String(m.id)} className="rounded-lg border border-[#E3E0D8] bg-white p-6 space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 border-b border-[#E3E0D8] pb-3">
                        <div>
                          <p className="font-mono-num text-xs text-[#6B7280]">
                            Module {Number(m.order_index)} · {String(m.status)}
                          </p>
                          <h2 className="mt-0.5 font-display text-lg font-semibold text-[#1F2937]">{String(m.title)}</h2>
                          <p className="mt-1 text-sm text-[#6B7280]">{String(m.description)}</p>
                          <p className="mt-1 text-xs text-[#52796F]">Objectives: {String(m.objectives)}</p>
                        </div>
                        {Boolean(m.isCompleted) && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52796F] shrink-0">
                            <CheckCircle2 className="h-4 w-4" /> Module Complete
                          </span>
                        )}
                      </div>

                      {videos.length > 0 && (
                        <div>
                          <h3 className="text-xs font-semibold text-[#2F3E46] mb-2">Required Videos (completed on open)</h3>
                          <div className="divide-y divide-[#E3E0D8] border border-[#E3E0D8] rounded-md">
                            {videos.map((v) => (
                              <div key={String(v.id)} className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-sm">
                                <div className="min-w-0">
                                  <p className="font-medium text-[#1F2937] flex items-center gap-2">
                                    {Boolean(v.completed) ? <CheckCircle2 className="h-4 w-4 text-[#52796F]" /> : <PlayCircle className="h-4 w-4 text-[#C05621]" />}
                                    <span>{String(v.title)}</span>
                                  </p>
                                  <p className="text-xs text-[#6B7280] ml-6">{String(v.description)} · {Number(v.duration_min)} min · v{Number(v.version)}</p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {accessLevel === 'ENROLLED_TRAINEE' && (
                                    <>
                                      <button onClick={() => handleOpenVideo(String(v.id), String(v.url))} className="rounded-md bg-[#2F3E46] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#243036]">
                                        {Boolean(v.completed) ? 'Reopen Video' : 'Open Video'}
                                      </button>
                                      <button
                                        onClick={() => setIssueTarget({ contentType: 'VIDEO', contentId: String(v.id), contentTitle: String(v.title) })}
                                        className="rounded-md border border-[#E3E0D8] px-2.5 py-1.5 text-xs text-[#6B7280] hover:text-[#DC2626]"
                                      >
                                        <AlertTriangle className="h-3.5 w-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {mats.length > 0 && (
                        <div>
                          <h3 className="text-xs font-semibold text-[#2F3E46] mb-2">Study Materials</h3>
                          <div className="space-y-3">
                            {mats.map((sm) => (
                              <div key={String(sm.id)} className="rounded-md border border-[#E3E0D8] bg-[#F9F8F6] p-4">
                                <div className="flex items-start justify-between gap-3">
                                  <p className="text-sm font-semibold text-[#1F2937] flex items-center gap-2">
                                    <BookOpen className="h-4 w-4 text-[#52796F]" />
                                    {String(sm.title)} <span className="font-mono-num text-xs font-normal text-[#6B7280]">v{Number(sm.version)}</span>
                                  </p>
                                  {accessLevel === 'ENROLLED_TRAINEE' && (
                                    <button
                                      onClick={() => setIssueTarget({ contentType: 'STUDY_MATERIAL', contentId: String(sm.id), contentTitle: String(sm.title) })}
                                      className="text-xs text-[#6B7280] hover:text-[#DC2626]"
                                    >
                                      Report Issue
                                    </button>
                                  )}
                                </div>
                                <p className="mt-2 text-xs text-[#1F2937] leading-relaxed whitespace-pre-wrap">{String(sm.content_text)}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {exs.length > 0 && (
                        <div>
                          <h3 className="text-xs font-semibold text-[#2F3E46] mb-2">Exercises (1 Attempt · Immediate Feedback)</h3>
                          <div className="divide-y divide-[#E3E0D8] border border-[#E3E0D8] rounded-md">
                            {exs.map((ex) => {
                              const att = ex.myAttempt as Record<string, unknown> | null;
                              return (
                                <div key={String(ex.id)} className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-sm">
                                  <div>
                                    <p className="font-medium text-[#1F2937]">{String(ex.title)}</p>
                                    <p className="text-xs text-[#6B7280]">
                                      {ex.deadline_enabled ? `Due ${formatDateTime(String(ex.deadline_at))}` : 'No deadline'} · v{Number(ex.current_version)}
                                      {att?.status === 'SUBMITTED' ? ` · Submitted (${Number(att.score_percent)}%)` : ''}
                                    </p>
                                  </div>
                                  {accessLevel === 'ENROLLED_TRAINEE' && att?.status !== 'SUBMITTED' && (
                                    <button onClick={() => setRunner({ type: 'EXERCISE', id: String(ex.id) })} className="rounded-md bg-[#2F3E46] px-3 py-1.5 text-xs font-medium text-white">
                                      Start Exercise
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {tests.length > 0 && (
                        <div>
                          <h3 className="text-xs font-semibold text-[#2F3E46] mb-2">Timed Tests & Gate Assessments</h3>
                          <div className="divide-y divide-[#E3E0D8] border border-[#E3E0D8] rounded-md">
                            {tests.map((t) => {
                              const att = t.myAttempt as Record<string, unknown> | null;
                              const isSubmitted = att?.status === 'SUBMITTED';
                              return (
                                <div key={String(t.id)} className="p-3.5 space-y-3">
                                  <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                                    <div>
                                      <p className="font-medium text-[#1F2937]">
                                        {String(t.title)} {t.is_gate ? <span className="text-xs font-semibold text-[#C05621]">· Gate Assessment</span> : ''}
                                      </p>
                                      <p className="text-xs text-[#6B7280] font-mono-num">
                                        {Number(t.total_marks)} marks · {Number(t.time_limit_min)} min · v{Number(t.current_version)} · {t.deadline_enabled ? `Due ${formatDateTime(String(t.deadline_at))}` : 'No deadline'}
                                        {isSubmitted ? ` · Score: ${Number(att?.score_percent)}% (${att?.passed ? 'Passed' : 'Not Passed'})` : ''}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {accessLevel === 'ENROLLED_TRAINEE' && !isSubmitted && (
                                        <button onClick={() => setRunner({ type: 'TEST', id: String(t.id) })} className="rounded-md bg-[#C05621] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#9C4217]">
                                          Start Timed Test
                                        </button>
                                      )}
                                      {(isSubmitted || accessLevel !== 'ENROLLED_TRAINEE') && (
                                        <button
                                          onClick={() => setAnalyticsTestId(analyticsTestId === String(t.id) ? null : String(t.id))}
                                          className="rounded-md border border-[#E3E0D8] px-3 py-1.5 text-xs font-medium text-[#2F3E46] hover:bg-[#F2F0EC]"
                                        >
                                          {analyticsTestId === String(t.id) ? 'Hide Analytics' : 'Time Analytics'}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  {analyticsTestId === String(t.id) && <TestAnalyticsChart testId={String(t.id)} />}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'simulations' && (
            <div className="space-y-5">
              {simulations.length === 0 ? (
                <EmptyBlock title="No simulations attached" description="Simulations are optional exploratory sandboxes and do not count toward formal completion." />
              ) : (
                simulations.map((s) => <SimulationCard key={String(s.id)} sim={s as never} />)
              )}
            </div>
          )}

          {tab === 'optional' && (
            <div className="space-y-4">
              {optionalMaterials.length === 0 ? (
                <EmptyBlock title="No optional materials" description="Optional readings remain distinct from required curriculum and formal completion." />
              ) : (
                optionalMaterials.map((om) => (
                  <div key={String(om.id)} className="rounded-lg border border-[#E3E0D8] bg-white p-5">
                    <p className="text-xs text-[#6B7280]">Optional Material · Excluded from module completion</p>
                    <h3 className="mt-1 font-display text-base font-semibold text-[#1F2937]">{String(om.title)}</h3>
                    <p className="mt-1 text-sm text-[#6B7280]">{String(om.description)}</p>
                    {Boolean(om.notes) && <p className="mt-2 text-xs text-[#52796F]">{String(om.notes)}</p>}
                    {Boolean(om.resource_url) && (
                      <a href={String(om.resource_url)} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#C05621] hover:underline">
                        Open Resource <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'comms' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-lg border border-[#E3E0D8] bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-[#1F2937]">Live Classes & Doubt Sessions</h3>
                  <Link to="/trainee/live-classes" className="text-xs font-medium text-[#C05621] hover:underline">
                    All Live Classes
                  </Link>
                </div>
                {meetings.length === 0 ? (
                  <p className="text-sm text-[#6B7280]">No live classes scheduled for this course yet.</p>
                ) : (
                  <div className="divide-y divide-[#E3E0D8]">
                    {meetings.map((mt) => {
                      const state = String(mt.sessionState || 'UPCOMING');
                      const canJoin = Boolean(mt.canJoin) && Boolean(mt.link_url);
                      return (
                        <div key={String(mt.id)} className="py-3 text-sm space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs text-[#52796F]">
                              {String(mt.meeting_type).replace('_', ' ')} · {String(mt.platform || 'Video Meeting')} · {String(mt.duration_minutes || 60)} min
                            </p>
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                state === 'LIVE_NOW'
                                  ? 'bg-[#FEF2F2] text-[#C05621]'
                                  : state === 'CANCELLED'
                                    ? 'bg-[#F3F4F6] text-[#6B7280] line-through'
                                    : state === 'PAST'
                                      ? 'bg-[#F3F4F6] text-[#6B7280]'
                                      : 'bg-[#E9F0EE] text-[#2F3E46]'
                              }`}
                            >
                              {state === 'LIVE_NOW' ? 'Live Now' : state === 'PAST' ? 'Completed' : state === 'CANCELLED' ? 'Cancelled' : 'Upcoming'}
                            </span>
                          </div>
                          <p className="font-medium text-[#1F2937]">{String(mt.title)}</p>
                          <p className="font-mono-num text-xs text-[#6B7280]">
                            {formatDateTime(String(mt.scheduled_at))} · Host: {String(mt.host_name)}
                          </p>
                          {Boolean(mt.notes) && <p className="text-xs text-[#6B7280]">{String(mt.notes)}</p>}
                          {canJoin && (
                            <a
                              href={String(mt.link_url)}
                              target="_blank"
                              rel="noreferrer"
                              className={`mt-1.5 inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-white ${
                                state === 'LIVE_NOW' ? 'bg-[#C05621] hover:bg-[#9C4217]' : 'bg-[#2F3E46] hover:bg-[#1F2937]'
                              }`}
                            >
                              Join Class <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-[#E3E0D8] bg-white p-5 space-y-3">
                <h3 className="font-display text-base font-semibold text-[#1F2937]">Course Announcements</h3>
                {announcements.length === 0 ? (
                  <p className="text-sm text-[#6B7280]">No announcements visible for your account.</p>
                ) : (
                  <div className="divide-y divide-[#E3E0D8]">
                    {announcements.map((a) => (
                      <div key={String(a.id)} className="py-3 text-sm">
                        <p className="text-xs text-[#6B7280]">{String(a.author_name)} · {String(a.visibility)} · {formatDate(String(a.created_at))}</p>
                        <p className="font-medium text-[#1F2937]">{String(a.title)}</p>
                        <p className="mt-1 text-xs text-[#6B7280] leading-relaxed">{String(a.body)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Course-specific local TF-IDF chatbot drawer — ONLY for enrolled TRAINEES! */}
      {accessLevel === 'ENROLLED_TRAINEE' && id && (
        <CourseChatbotDrawer courseId={id} courseCode={String(course.code)} />
      )}

      {/* Assessment Full-Screen Runner */}
      {runner && id && (
        <AssessmentRunnerModal
          type={runner.type}
          id={runner.id}
          courseId={id}
          onClose={() => setRunner(null)}
          onCompleted={load}
        />
      )}

      {/* Issue Reporting Modal */}
      <Modal open={Boolean(issueTarget)} onClose={() => setIssueTarget(null)} title="Report Content Issue">
        <form onSubmit={submitIssue} className="space-y-4">
          <p className="text-xs text-[#6B7280]">
            Item: <strong className="text-[#1F2937]">{issueTarget?.contentTitle}</strong> ({issueTarget?.contentType})
          </p>
          <div>
            <label className="block text-xs font-medium text-[#1F2937] mb-1">Issue Category</label>
            <select value={issueCategory} onChange={(e) => setIssueCategory(e.target.value)} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
              <option value="Misinformation">Misinformation (Comment Required)</option>
              <option value="Audio / Technical Error">Audio / Technical Error</option>
              <option value="Formatting / Typo">Formatting / Typo</option>
              <option value="Outdated Reference">Outdated Reference</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1F2937] mb-1">Comment</label>
            <textarea
              rows={4}
              required={issueCategory === 'Misinformation'}
              value={issueComment}
              onChange={(e) => setIssueComment(e.target.value)}
              placeholder="Describe the issue clearly…"
              className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setIssueTarget(null)} className="rounded-md border border-[#E3E0D8] px-4 py-2 text-xs font-medium">Cancel</button>
            <button type="submit" className="rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">Submit Report</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const TraineeCertificatesPage: React.FC = () => {
  const [certs, setCerts] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ certificates: Array<Record<string, unknown>> }>('/api/certificates/mine')
      .then((d) => setCerts(d.certificates))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader title="My Certificates" subtitle="Download AUTO-generated PDF certificates with QR codes or faculty-assigned external certificates." />
      {loading ? (
        <LoadingBlock />
      ) : certs.length === 0 ? (
        <EmptyBlock title="No certificates issued yet" description="Complete all required videos and pass the gate assessment for every published module in a course." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {certs.map((c) => (
            <div key={String(c.id)} className="rounded-lg border border-[#E3E0D8] bg-white p-6 space-y-3">
              <p className="font-mono-num text-xs text-[#52796F]">
                {String(c.status)} · {String(c.mode_issued)} · Issued {formatDate(String(c.issued_at))}
              </p>
              <h3 className="font-display text-lg font-semibold text-[#1F2937]">{String(c.course_code)}: {String(c.course_title)}</h3>
              <p className="font-mono-num text-xs text-[#6B7280] break-all">Hash: {String(c.certificate_hash)}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href={`/api/certificates/${String(c.id)}/download`}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#243036]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </a>
                <Link
                  to={`/verify/${String(c.certificate_hash)}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E3E0D8] px-4 py-2 text-xs font-medium text-[#2F3E46] hover:bg-[#F2F0EC]"
                >
                  Verify Publicly
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const OfflineWorkspacePage: React.FC = () => {
  const [bundles, setBundles] = useState<CachedCourseBundle[]>([]);
  const [queue, setQueue] = useState<QueuedSubmission[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  const load = async () => {
    setBundles(await listOfflineBundles());
    setQueue(await listQueuedSubmissions());
  };

  useEffect(() => {
    load();
  }, []);

  const syncItem = async (item: QueuedSubmission) => {
    setStatusMsg('');
    await updateQueuedSubmissionState(item.id, 'SYNCING');
    await load();
    try {
      await apiFetch(`/api/assessments/${item.assessmentType}/${item.assessmentId}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          attemptToken: item.attemptToken,
          assessmentVersionId: item.assessmentVersionId,
          answers: item.answers,
        }),
      });
      await updateQueuedSubmissionState(item.id, 'SUBMITTED');
      setStatusMsg(`Synced "${item.assessmentTitle}" successfully.`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        await updateQueuedSubmissionState(item.id, 'CONFLICT', err.message);
      } else {
        await updateQueuedSubmissionState(item.id, 'REJECTED', err instanceof Error ? err.message : 'Sync failed');
      }
    }
    await load();
  };

  const removeItem = async (id: string) => {
    await removeQueuedSubmission(id);
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Offline Workspace (PWA & IndexedDB)"
        subtitle="Manage cached syllabus notes and retry queued assessment submissions with explicit conflict states."
      />
      {statusMsg && <AlertMessage kind="success" message={statusMsg} onDismiss={() => setStatusMsg('')} />}

      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-[#1F2937]">Queued Assessment Submissions</h2>
        {queue.length === 0 ? (
          <EmptyBlock title="Queue is empty" description="Assessments submitted while offline appear here with states: Queued, Syncing, Submitted, Rejected, or Conflict." />
        ) : (
          <div className="space-y-3">
            {queue.map((q) => (
              <div key={q.id} className="rounded-lg border border-[#E3E0D8] bg-white p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono-num text-xs text-[#6B7280]">State: <strong className={q.state === 'CONFLICT' || q.state === 'REJECTED' ? 'text-[#DC2626]' : q.state === 'SUBMITTED' ? 'text-[#52796F]' : 'text-[#D97706]'}>{q.state}</strong> · Queued {formatDateTime(q.queuedAt)}</p>
                  <p className="mt-1 font-medium text-[#1F2937]">{q.assessmentTitle} ({q.assessmentType})</p>
                  {q.lastError && <p className="mt-1 text-xs text-[#DC2626]">{q.lastError}</p>}
                </div>
                <div className="flex items-center gap-2">
                  {q.state !== 'SUBMITTED' && (
                    <button onClick={() => syncItem(q)} className="inline-flex items-center gap-1.5 rounded-md bg-[#2F3E46] px-3 py-1.5 text-xs font-medium text-white">
                      <RefreshCw className="h-3.5 w-3.5" /> Sync Now
                    </button>
                  )}
                  <button onClick={() => removeItem(q.id)} className="rounded-md border border-[#E3E0D8] p-1.5 text-[#6B7280] hover:text-[#DC2626]" aria-label="Remove item">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-[#1F2937]">Cached Course Notes & Syllabus</h2>
        {bundles.length === 0 ? (
          <EmptyBlock title="No offline bundles cached" description="Open an enrolled course and click “Save Notes for Offline Access” to cache authorized materials." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bundles.map((b) => (
              <div key={b.courseId} className="rounded-lg border border-[#E3E0D8] bg-white p-5">
                <p className="font-mono-num text-xs text-[#6B7280]">{String(b.course.code)} · Cached {formatDateTime(b.cachedAt)}</p>
                <h3 className="mt-1 font-display text-base font-semibold text-[#1F2937]">{String(b.course.title)}</h3>
                <p className="mt-1 text-xs text-[#6B7280]">{b.modules.length} modules · {b.chatbotDocs.length} local retrieval entries</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
