import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Bookmark, ExternalLink, Plus, Trash2, Upload } from 'lucide-react';
import { apiFetch, formatDate, formatDateTime } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AlertMessage, EmptyBlock, LoadingBlock, Modal, PageHeader } from '../components/SharedUI';

// ========================
// OPPORTUNITY HUB (Shared Curator CRUD, Admin READ-ONLY, Trainee bookmark)
// ========================
export const OpportunityHubPage: React.FC = () => {
  const { user } = useAuth();
  const isCurator = user?.role === 'OPPORTUNITY_CURATOR';
  const isTrainee = user?.role === 'TRAINEE';

  const [category, setCategory] = useState<'ALL' | 'CONTESTS' | 'EXAMINATIONS' | 'SCHOLARSHIPS'>('ALL');
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'CONTESTS',
    organization: '',
    deadlineAt: '',
    linkUrl: 'https://',
  });

  const load = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{ opportunities: Array<Record<string, unknown>> }>(
        `/api/opportunities?category=${category}&includeArchived=${isCurator ? 'true' : 'false'}`
      );
      setItems(data.opportunities);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load opportunities.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const openCreate = () => {
    setEditing(null);
    setForm({ title: '', description: '', category: 'CONTESTS', organization: '', deadlineAt: '', linkUrl: 'https://' });
    setModalOpen(true);
  };

  const openEdit = (item: Record<string, unknown>) => {
    setEditing(item);
    setForm({
      title: String(item.title),
      description: String(item.description),
      category: String(item.category),
      organization: String(item.organization),
      deadlineAt: item.deadline_at ? String(item.deadline_at).slice(0, 10) : '',
      linkUrl: String(item.link_url),
    });
    setModalOpen(true);
  };

  const saveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const body = {
        ...form,
        deadlineAt: form.deadlineAt ? new Date(form.deadlineAt).toISOString() : null,
      };
      if (editing) {
        await apiFetch(`/api/opportunities/${String(editing.id)}`, { method: 'PATCH', body: JSON.stringify(body) });
        setNotice('Opportunity updated (shared Curator management).');
      } else {
        await apiFetch('/api/opportunities', { method: 'POST', body: JSON.stringify(body) });
        setNotice('Opportunity published to Hub.');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const toggleArchive = async (id: string, archive: boolean) => {
    try {
      await apiFetch(`/api/opportunities/${id}/archive`, { method: 'POST', body: JSON.stringify({ archived: archive }) });
      setNotice(archive ? 'Opportunity archived.' : 'Opportunity restored.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const toggleBookmark = async (id: string) => {
    try {
      await apiFetch(`/api/opportunities/${id}/bookmark`, { method: 'POST' });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bookmark failed.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Opportunity Hub"
        subtitle={
          isCurator
            ? 'Shared Curator workspace — any Curator can create, edit, or archive any entry.'
            : user?.role === 'ADMIN'
            ? 'Strictly read-only administrative oversight view.'
            : 'Browse verified contests, examinations, and scholarships.'
        }
        action={
          isCurator ? (
            <button onClick={openCreate} className="inline-flex items-center gap-1.5 rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white hover:bg-[#9C4217]">
              <Plus className="h-3.5 w-3.5" /> New Opportunity
            </button>
          ) : undefined
        }
      />

      {error && <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />}
      {notice && <AlertMessage kind="success" message={notice} onDismiss={() => setNotice('')} />}

      <div className="inline-flex flex-wrap gap-1 rounded-md border border-[#E3E0D8] bg-white p-1">
        {(['ALL', 'CONTESTS', 'EXAMINATIONS', 'SCHOLARSHIPS'] as const).map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`rounded px-3.5 py-1.5 text-xs font-medium ${
              category === cat ? 'bg-[#2F3E46] text-white' : 'text-[#6B7280] hover:text-[#1F2937]'
            }`}
          >
            {cat === 'ALL' ? 'All Categories' : cat.charAt(0) + cat.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingBlock />
      ) : items.length === 0 ? (
        <EmptyBlock title="No opportunities found" description="No entries exist in this category yet." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {items.map((o) => (
            <div key={String(o.id)} className={`rounded-lg border border-[#E3E0D8] bg-white p-6 flex flex-col ${o.isArchived ? 'opacity-65' : ''}`}>
              <div className="flex items-start justify-between gap-2 text-xs text-[#6B7280]">
                <span>{String(o.category)} · {String(o.organization)} {o.isArchived ? '· Archived' : ''}</span>
                {Boolean(o.deadline_at) && <span className="font-mono-num text-[#C05621]">Due {formatDate(String(o.deadline_at))}</span>}
              </div>
              <h3 className="mt-2 font-display text-lg font-semibold text-[#1F2937]">{String(o.title)}</h3>
              <p className="mt-2 text-sm text-[#6B7280] leading-relaxed flex-1">{String(o.description)}</p>
              <p className="mt-3 text-[11px] text-[#6B7280]">Created by {String(o.created_by_name)}{o.updated_by_name ? ` · Last edited by ${String(o.updated_by_name)}` : ''}</p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E0D8] pt-3">
                <a href={String(o.link_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-[#2F3E46] hover:text-[#C05621]">
                  Official Link <ExternalLink className="h-3 w-3" />
                </a>
                <div className="flex items-center gap-2">
                  {isTrainee && (
                    <button
                      onClick={() => toggleBookmark(String(o.id))}
                      className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-medium ${
                        o.isBookmarked ? 'border-[#C05621] bg-[#C05621]/10 text-[#C05621]' : 'border-[#E3E0D8] text-[#2F3E46]'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      {o.isBookmarked ? 'Bookmarked' : 'Bookmark'}
                    </button>
                  )}
                  {isCurator && (
                    <>
                      <button onClick={() => openEdit(o)} className="rounded-md border border-[#E3E0D8] px-3 py-1.5 text-xs font-medium text-[#2F3E46]">
                        Edit
                      </button>
                      <button
                        onClick={() => toggleArchive(String(o.id), !o.isArchived)}
                        className="rounded-md border border-[#E3E0D8] px-3 py-1.5 text-xs font-medium text-[#6B7280] hover:text-[#DC2626]"
                      >
                        {o.isArchived ? 'Restore' : 'Archive'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Opportunity' : 'Create Opportunity'}>
        <form onSubmit={saveForm} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
                <option value="CONTESTS">Contests</option>
                <option value="EXAMINATIONS">Examinations</option>
                <option value="SCHOLARSHIPS">Scholarships</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Organization</label>
              <input required value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Description (optional)</label>
            <textarea rows={3} placeholder="Optional summary…" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Deadline (optional)</label>
              <input type="date" value={form.deadlineAt} onChange={(e) => setForm({ ...form, deadlineAt: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Link URL</label>
              <input type="url" required value={form.linkUrl} onChange={(e) => setForm({ ...form, linkUrl: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-md border border-[#E3E0D8] px-4 py-2 text-xs font-medium">Cancel</button>
            <button type="submit" className="rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">Save Opportunity</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

// ========================
// ISSUE REPORTING, VOTING & ANALYTICS DASHBOARD (Section 16)
// ========================
export const IssuesWorkspacePage: React.FC = () => {
  const { user } = useAuth();
  const isTrainee = user?.role === 'TRAINEE';
  const canTakeAction = user?.role === 'COURSE_CREATOR' || user?.role === 'COURSE_MENTOR';
  const canSeeAnalytics = !isTrainee;

  const [issues, setIssues] = useState<Array<Record<string, unknown>>>([]);
  const [statusBreakdown, setStatusBreakdown] = useState<Record<string, { count: number; percent: number }>>({});
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'RESOLVED' | 'UNRESOLVED' | 'READDRESSAL_REQUIRED' | 'OPEN' | 'WAITING_FOR_RESPONSES' | 'ACTION_TAKEN'>('ALL');
  const [analytics, setAnalytics] = useState<Record<string, unknown> | null>(null);
  const [view, setView] = useState<'list' | 'overall' | 'monthly' | 'yearly' | 'courses'>('list');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [actionModal, setActionModal] = useState<Record<string, unknown> | null>(null);
  const [actionDesc, setActionDesc] = useState('');

  const load = async () => {
    try {
      const res = await apiFetch<{
        issues: Array<Record<string, unknown>>;
        statusBreakdown?: Record<string, { count: number; percent: number }>;
      }>('/api/issues');
      setIssues(res.issues);
      if (res.statusBreakdown) {
        setStatusBreakdown(res.statusBreakdown);
      }
      if (canSeeAnalytics) {
        const a = await apiFetch<Record<string, unknown>>('/api/issues/analytics');
        setAnalytics(a);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load issues.');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const recordAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal) return;
    try {
      await apiFetch(`/api/issues/${String(actionModal.id)}/action`, {
        method: 'POST',
        body: JSON.stringify({ description: actionDesc }),
      });
      setNotice('Corrective action recorded. Original reporters notified to vote Yes/No.');
      setActionModal(null);
      setActionDesc('');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record action.');
    }
  };

  const castVote = async (issueId: string, voteYes: boolean) => {
    try {
      const res = await apiFetch<{
        status: string;
        Y: number;
        N: number;
        R: number;
        readdressalBlockedBy24h?: boolean;
        readdressalRemainingHours?: number;
      }>(`/api/issues/${issueId}/vote`, {
        method: 'POST',
        body: JSON.stringify({ voteYes }),
      });
      const waitNote = res.readdressalBlockedBy24h
        ? ` Readdressal Required is gated until 24 hours elapse from creation (${res.readdressalRemainingHours}h remaining).`
        : '';
      setNotice(`Vote recorded (${res.Y}/${res.N} Yes, ${res.R}/${res.N} responded). Issue status: ${res.status}.${waitNote}`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cast vote.');
    }
  };

  const overall = analytics?.overall as Record<string, unknown> | undefined;
  const monthly = (analytics?.monthly as Array<Record<string, unknown>>) || [];
  const yearly = (analytics?.yearly as Array<Record<string, unknown>>) || [];
  const byCourse = (analytics?.byCourse as Array<Record<string, unknown>>) || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Issue Status & Resolution"
        subtitle="Volume-based severity, SLA tracking, corrective actions, and exact integer rational Yes/No reporter voting."
      />
      {error && <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />}
      {notice && <AlertMessage kind="success" message={notice} onDismiss={() => setNotice('')} />}

      {canSeeAnalytics && (
        <div className="inline-flex flex-wrap gap-1 rounded-md border border-[#E3E0D8] bg-white p-1">
          {(
            [
              ['list', `Active Issues (${issues.length})`],
              ['overall', 'Overall View'],
              ['monthly', 'Monthly (12 Mo)'],
              ['yearly', 'Yearly View'],
              ['courses', 'Course-Wise'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setView(k)}
              className={`rounded px-3.5 py-1.5 text-xs font-medium ${view === k ? 'bg-[#2F3E46] text-white' : 'text-[#6B7280] hover:text-[#1F2937]'}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {view === 'list' && (() => {
        const total = issues.length;
        const fallbackStat = (count: number) => ({
          count,
          percent: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
        });
        const statFor = (key: string, fallbackCount: number) =>
          statusBreakdown[key] && typeof statusBreakdown[key].count === 'number'
            ? statusBreakdown[key]
            : fallbackStat(fallbackCount);

        const filterDefs: Array<{
          key: typeof statusFilter;
          label: string;
          stat: { count: number; percent: number };
        }> = [
          { key: 'ALL', label: 'All', stat: { count: total, percent: total > 0 ? 100 : 0 } },
          { key: 'RESOLVED', label: 'Resolved', stat: statFor('RESOLVED', issues.filter((i) => i.status === 'RESOLVED').length) },
          { key: 'UNRESOLVED', label: 'Unresolved', stat: statFor('UNRESOLVED', issues.filter((i) => i.status !== 'RESOLVED').length) },
          { key: 'READDRESSAL_REQUIRED', label: 'Readdressal Required', stat: statFor('READDRESSAL_REQUIRED', issues.filter((i) => i.status === 'READDRESSAL_REQUIRED').length) },
          { key: 'OPEN', label: 'Open', stat: statFor('OPEN', issues.filter((i) => i.status === 'OPEN').length) },
          { key: 'WAITING_FOR_RESPONSES', label: 'Waiting for Responses', stat: statFor('WAITING_FOR_RESPONSES', issues.filter((i) => i.status === 'WAITING_FOR_RESPONSES').length) },
          { key: 'ACTION_TAKEN', label: 'Action Taken', stat: statFor('ACTION_TAKEN', issues.filter((i) => Number(i.actionCount || ((i.actions as unknown[])?.length ?? 0)) > 0 && i.status !== 'RESOLVED').length) },
        ];

        const filteredIssues = issues.filter((iss) => {
          const st = String(iss.status);
          const actionCount = Number(iss.actionCount ?? ((iss.actions as unknown[])?.length ?? 0));
          switch (statusFilter) {
            case 'RESOLVED':
              return st === 'RESOLVED';
            case 'UNRESOLVED':
              return st !== 'RESOLVED';
            case 'READDRESSAL_REQUIRED':
              return st === 'READDRESSAL_REQUIRED';
            case 'OPEN':
              return st === 'OPEN';
            case 'WAITING_FOR_RESPONSES':
              return st === 'WAITING_FOR_RESPONSES';
            case 'ACTION_TAKEN':
              return actionCount > 0 && st !== 'RESOLVED';
            default:
              return true;
          }
        });

        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {filterDefs.map((f) => {
                const active = statusFilter === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setStatusFilter(f.key)}
                    className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-[#2F3E46] bg-[#2F3E46] text-white'
                        : 'border-[#E3E0D8] bg-white text-[#1F2937] hover:border-[#2F3E46]/40'
                    }`}
                  >
                    <p className={`text-[11px] font-medium leading-tight ${active ? 'text-white/85' : 'text-[#6B7280]'}`}>
                      {f.label}
                    </p>
                    <div className="mt-1 flex items-baseline justify-between gap-1 font-mono-num">
                      <span className="text-lg font-semibold">{f.stat.count}</span>
                      <span className={`text-[11px] ${active ? 'text-white/80' : 'text-[#6B7280]'}`}>{f.stat.percent}%</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {filteredIssues.length === 0 ? (
              <EmptyBlock
                title={total === 0 ? 'No issues found' : `No issues in "${filterDefs.find((f) => f.key === statusFilter)?.label}"`}
                description={
                  total === 0
                    ? (isTrainee ? 'Issues you report inside enrolled courses will appear here.' : 'No issues reported for your assigned courses.')
                    : 'Choose another status filter above to view existing issues.'
                }
              />
            ) : (
              <div className="space-y-4">
                {filteredIssues.map((iss) => {
                  const reports = (iss.reports as Array<Record<string, unknown>>) || [];
                  const actions = (iss.actions as Array<Record<string, unknown>>) || [];
                  const waiting24h = iss.status !== 'RESOLVED' && iss.status !== 'READDRESSAL_REQUIRED' && iss.readdressalUnlocked === false;
                  return (
                    <div key={String(iss.id)} className="rounded-lg border border-[#E3E0D8] bg-white p-6 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                        <div>
                          <p className="font-mono-num text-xs text-[#6B7280]">
                            {String(iss.course_code)} · {String(iss.content_type)} · {String(iss.category)} · Severity: <strong className="text-[#1F2937]">{String(iss.severity)}</strong> ({Number(iss.reportCount)} reports)
                          </p>
                          <h3 className="mt-1 font-display text-lg font-semibold text-[#1F2937]">{String(iss.content_title)}</h3>
                          <p className="mt-1 text-xs font-medium text-[#2F3E46]">
                            Status: {String(iss.status).replace(/_/g, ' ')} · Votes: {Number(iss.yesVotes)} Yes / {Number(iss.totalResponses)} responded of {Number(iss.reportCount)} reporters
                          </p>
                          {waiting24h && (
                            <p className="mt-1 text-xs text-[#D97706]">
                              24h readdressal gate active · {Number(iss.readdressalRemainingHours)}h remaining before Readdressal Required can trigger (reported {formatDateTime(String(iss.created_at))})
                            </p>
                          )}
                        </div>
                        <div className="text-left sm:text-right font-mono-num text-xs">
                          {iss.status === 'RESOLVED' ? (
                            <span className="font-semibold text-[#52796F]">Resolved</span>
                          ) : iss.isOverdue ? (
                            <span className="font-semibold text-[#DC2626]">Overdue by {Math.abs(Number(iss.slaRemainingHours))}h</span>
                          ) : (
                            <span className="text-[#D97706]">{Number(iss.slaRemainingHours)}h remaining in SLA</span>
                          )}
                          {Boolean(iss.escalated) && <p className="text-[#DC2626] mt-0.5">Escalated to Admin</p>}
                        </div>
                      </div>

                  <div className="border-t border-[#E3E0D8] pt-3 space-y-2">
                    <p className="text-xs font-semibold text-[#2F3E46]">Individual Reports</p>
                    {reports.map((r) => (
                      <div key={String(r.id)} className="rounded bg-[#F9F8F6] px-3 py-2 text-xs text-[#1F2937]">
                        <span className="font-medium">{String(r.reporter_name)}</span>
                        <span className="text-[#6B7280]"> · {formatDateTime(String(r.created_at))}</span>
                        <p className="mt-0.5 text-[#6B7280]">{String(r.comment || 'No comment provided.')}</p>
                      </div>
                    ))}
                  </div>

                  {actions.length > 0 && (
                    <div className="border-t border-[#E3E0D8] pt-3 space-y-2">
                      <p className="text-xs font-semibold text-[#52796F]">Corrective Actions Taken</p>
                      {actions.map((a) => (
                        <div key={String(a.id)} className="rounded bg-[#E9F0EE]/60 px-3 py-2 text-xs">
                          <span className="font-medium text-[#2F3E46]">{String(a.actor_name)}</span> · {formatDateTime(String(a.created_at))}
                          <p className="mt-0.5 text-[#1F2937]">{String(a.description)}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    {canTakeAction && iss.status !== 'RESOLVED' && (
                      <button
                        onClick={() => { setActionModal(iss); setActionDesc(''); }}
                        className="rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#243036]"
                      >
                        Record Corrective Action
                      </button>
                    )}
                    {isTrainee && Boolean(iss.isOriginalReporter) && actions.length > 0 && iss.status !== 'RESOLVED' && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[#6B7280]">Verify fix:</span>
                        <button
                          onClick={() => castVote(String(iss.id), true)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium ${iss.myVote === true ? 'bg-[#52796F] text-white' : 'border border-[#E3E0D8] text-[#2F3E46]'}`}
                        >
                          Yes, Resolved
                        </button>
                        <button
                          onClick={() => castVote(String(iss.id), false)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium ${iss.myVote === false ? 'bg-[#DC2626] text-white' : 'border border-[#E3E0D8] text-[#2F3E46]'}`}
                        >
                          No, Readdress
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {view === 'overall' && overall && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            ['Total Issues', overall.total],
            ['Resolved Issues', overall.resolved],
            ['Unresolved Issues', overall.unresolved],
            ['Readdressal Required', overall.readdressal],
            ['Issues Addressed', overall.addressed],
            ['Successful Resolutions', overall.successfulResolutions],
            ['Resolution Percentage', `${String(overall.resolutionPercent)}%`],
            ['High Severity', (overall.severityDistribution as Record<string, number>).HIGH],
          ].map(([label, val]) => (
            <div key={String(label)} className="rounded-lg border border-[#E3E0D8] bg-white p-5">
              <p className="text-xs text-[#6B7280]">{String(label)}</p>
              <p className="mt-1 font-mono-num text-2xl font-semibold text-[#2F3E46]">{String(val)}</p>
            </div>
          ))}
        </div>
      )}

      {view === 'monthly' && (
        <div className="rounded-lg border border-[#E3E0D8] bg-white p-6">
          <h3 className="mb-4 font-display text-base font-semibold text-[#1F2937]">Monthly Issue Volume (All 12 Months)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E0D8" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#6B7280' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6B7280' }} />
                <Tooltip />
                <Bar dataKey="total" name="Total" fill="#2F3E46" radius={[3, 3, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="#52796F" radius={[3, 3, 0, 0]} />
                <Bar dataKey="unresolved" name="Unresolved" fill="#C05621" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {view === 'yearly' && (
        <div className="rounded-lg border border-[#E3E0D8] bg-white overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E3E0D8] bg-[#F9F8F6] text-xs text-[#6B7280]">
              <tr>
                <th className="px-4 py-3 font-medium">Year</th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
                <th className="px-4 py-3 font-medium text-right">Resolved</th>
                <th className="px-4 py-3 font-medium text-right">Unresolved</th>
                <th className="px-4 py-3 font-medium text-right">Readdressal</th>
                <th className="px-4 py-3 font-medium text-right">Resolution %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E0D8] font-mono-num">
              {yearly.map((y) => (
                <tr key={String(y.year)}>
                  <td className="px-4 py-3 font-sans font-medium">{String(y.year)}</td>
                  <td className="px-4 py-3 text-right">{Number(y.total)}</td>
                  <td className="px-4 py-3 text-right text-[#52796F]">{Number(y.resolved)}</td>
                  <td className="px-4 py-3 text-right text-[#C05621]">{Number(y.unresolved)}</td>
                  <td className="px-4 py-3 text-right">{Number(y.readdressal)}</td>
                  <td className="px-4 py-3 text-right">{Number(y.resolutionPercent)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view === 'courses' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {byCourse.map((c) => (
            <div key={String(c.courseId)} className="rounded-lg border border-[#E3E0D8] bg-white p-5 space-y-2">
              <p className="font-mono-num text-xs text-[#6B7280]">{String(c.courseCode)}</p>
              <h3 className="font-display text-base font-semibold text-[#1F2937]">{String(c.courseTitle)}</h3>
              <dl className="grid grid-cols-2 gap-2 pt-2 text-xs font-mono-num">
                <div><dt className="text-[#6B7280] font-sans">Total</dt><dd className="font-semibold">{Number(c.total)}</dd></div>
                <div><dt className="text-[#6B7280] font-sans">Resolved</dt><dd className="font-semibold text-[#52796F]">{Number(c.resolved)}</dd></div>
                <div><dt className="text-[#6B7280] font-sans">Unresolved</dt><dd className="font-semibold text-[#C05621]">{Number(c.unresolved)}</dd></div>
                <div><dt className="text-[#6B7280] font-sans">Resolution %</dt><dd className="font-semibold">{Number(c.resolutionPercent)}%</dd></div>
              </dl>
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(actionModal)} onClose={() => setActionModal(null)} title="Record Corrective Action">
        <form onSubmit={recordAction} className="space-y-4">
          <p className="text-xs text-[#6B7280]">Original reporters will be notified to cast Yes/No verification votes.</p>
          <textarea
            rows={4}
            value={actionDesc}
            onChange={(e) => setActionDesc(e.target.value)}
            placeholder="Describe the fix applied (optional)…"
            className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setActionModal(null)} className="rounded-md border border-[#E3E0D8] px-4 py-2 text-xs font-medium">Cancel</button>
            <button type="submit" className="rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white">Submit Action</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

// ========================
// TRAINER LIBRARY (Section 14 — 7 sections, distinct from course curriculum)
// ========================
export const TrainerLibraryPage: React.FC = () => {
  const [sections, setSections] = useState<string[]>([]);
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [activeSection, setActiveSection] = useState('ALL');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ section: 'PUBLICATIONS', title: '', description: '', resourceUrl: '' });
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    const res = await apiFetch<{ sections: string[]; items: Array<Record<string, unknown>> }>('/api/library/mine');
    setSections(res.sections);
    setItems(res.items);
  };

  useEffect(() => {
    load().catch((e) => setError(e instanceof Error ? e.message : 'Unable to load library.'));
  }, []);

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const fd = new FormData();
      fd.append('section', form.section);
      fd.append('title', form.title);
      fd.append('description', form.description);
      if (form.resourceUrl) fd.append('resourceUrl', form.resourceUrl);
      if (file) fd.append('file', file);
      await apiFetch('/api/library/items', { method: 'POST', body: fd });
      setNotice('Resource added to your Trainer Library.');
      setOpen(false);
      setForm({ section: 'PUBLICATIONS', title: '', description: '', resourceUrl: '' });
      setFile(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const remove = async (id: string) => {
    await apiFetch(`/api/library/items/${id}`, { method: 'DELETE' });
    setNotice('Item removed.');
    load();
  };

  const visible = activeSection === 'ALL' ? items : items.filter((i) => i.section === activeSection);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trainer Library"
        subtitle="Your personal professional archive across seven sections — distinct from course curriculum."
        action={
          <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white hover:bg-[#9C4217]">
            <Upload className="h-3.5 w-3.5" /> Add Library Item
          </button>
        }
      />

      {error && <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />}
      {notice && <AlertMessage kind="success" message={notice} onDismiss={() => setNotice('')} />}

      <div className="flex flex-wrap gap-1.5">
        {['ALL', ...sections].map((sec) => (
          <button
            key={sec}
            onClick={() => setActiveSection(sec)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              activeSection === sec ? 'border-[#2F3E46] bg-[#2F3E46] text-white' : 'border-[#E3E0D8] bg-white text-[#6B7280]'
            }`}
          >
            {sec === 'ALL' ? `All (${items.length})` : sec.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyBlock title="No items in this section" description="Add publications, research papers, projects, presentations, recorded lectures, study materials, or other resources." />
      ) : (
        <div className="divide-y divide-[#E3E0D8] rounded-lg border border-[#E3E0D8] bg-white">
          {visible.map((item) => (
            <div key={String(item.id)} className="p-5 flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs font-mono-num text-[#6B7280]">
                  {String(item.section).replace(/_/g, ' ')} · Uploaded {formatDate(String(item.uploaded_at))} · Updated {formatDate(String(item.updated_at))}
                </p>
                <h3 className="mt-1 font-display text-base font-semibold text-[#1F2937]">{String(item.title)}</h3>
                <p className="mt-1 text-sm text-[#6B7280]">{String(item.description)}</p>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
                  {Boolean(item.resource_url) && (
                    <a href={String(item.resource_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-[#C05621] hover:underline">
                      External Link <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {Boolean(item.stored_file) && (
                    <a href={`/api/library/files/${String(item.id)}`} className="font-medium text-[#2F3E46] hover:underline">
                      Download {String(item.original_name || 'file')}
                    </a>
                  )}
                </div>
              </div>
              <button onClick={() => remove(String(item.id))} className="text-[#6B7280] hover:text-[#DC2626]" aria-label="Delete item">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Add Trainer Library Resource">
        <form onSubmit={addItem} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Section</label>
            <select value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
              {sections.map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Description (optional)</label>
            <textarea rows={3} placeholder="Optional summary…" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Resource Link (optional)</label>
            <input type="url" value={form.resourceUrl} onChange={(e) => setForm({ ...form, resourceUrl: e.target.value })} placeholder="https://..." className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Upload File (PDF, PPTX, DOCX, TXT, PNG, JPEG · max 10 MB)</label>
            <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-md border border-[#E3E0D8] px-4 py-2 text-xs font-medium">Cancel</button>
            <button type="submit" className="rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">Save Resource</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
