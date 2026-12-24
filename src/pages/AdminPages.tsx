import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { AlertTriangle, CheckCircle2, FolderOpen, Plus } from 'lucide-react';
import { apiFetch, formatDate, roleLabel } from '../lib/api';
import { AlertMessage, EmptyBlock, LoadingBlock, Modal, PageHeader } from '../components/SharedUI';

export const AdminOverviewPage: React.FC = () => {
  const [data, setData] = useState<{ counts: Record<string, number>; roleDistribution: Array<{ role: string; count: number }> } | null>(null);

  useEffect(() => {
    apiFetch<typeof data>('/api/admin/overview').then(setData);
  }, []);

  if (!data) return <LoadingBlock />;
  const c = data.counts;

  return (
    <div className="space-y-6">
      <PageHeader title="Administrator Overview" subtitle="Platform operational analytics, trainer approvals, SLA escalations, and role distribution." />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ['Total Accounts', c.totalUsers],
          ['Pending Trainer Approvals', c.pendingTrainers],
          ['Published Courses', c.publishedCourses],
          ['Total Enrollments', c.totalEnrollments],
          ['Open Issues', c.openIssues],
          ['Overdue SLA Escalations', c.overdueIssues],
          ['Certificates Issued', c.certificatesIssued],
          ['Active Opportunities', c.opportunitiesActive],
        ].map(([label, val]) => (
          <div key={String(label)} className="rounded-lg border border-[#E3E0D8] bg-white p-5">
            <p className="text-xs text-[#6B7280]">{String(label)}</p>
            <p className={`mt-1 font-mono-num text-2xl font-semibold ${label === 'Overdue SLA Escalations' && Number(val) > 0 ? 'text-[#DC2626]' : 'text-[#2F3E46]'}`}>{String(val)}</p>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-[#E3E0D8] bg-white p-6">
        <h2 className="mb-4 font-display text-base font-semibold text-[#1F2937]">Account Distribution Across Five Roles</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.roleDistribution}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E3E0D8" />
              <XAxis dataKey="role" tick={{ fontSize: 12, fill: '#6B7280' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6B7280' }} />
              <Tooltip />
              <Bar dataKey="count" fill="#2F3E46" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [notice, setNotice] = useState('');

  const load = () => apiFetch<{ users: Array<Record<string, unknown>> }>('/api/admin/users').then((d) => setUsers(d.users));
  useEffect(() => { load(); }, []);

  const updateApproval = async (trainerId: string, status: 'APPROVED' | 'REJECTED') => {
    await apiFetch(`/api/admin/trainers/${trainerId}/approval`, { method: 'PATCH', body: JSON.stringify({ status }) });
    setNotice(`Trainer approval set to ${status}.`);
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Users & Trainer Approvals" subtitle="Review single-role accounts and approve or reject trainer profiles." />
      {notice && <AlertMessage kind="success" message={notice} onDismiss={() => setNotice('')} />}
      <div className="rounded-lg border border-[#E3E0D8] bg-white overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E3E0D8] bg-[#F9F8F6] text-xs text-[#6B7280]">
            <tr>
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Joined</th>
              <th className="px-4 py-3 font-medium">Trainer Status</th>
              <th className="px-4 py-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3E0D8]">
            {users.map((u) => (
              <tr key={String(u.id)}>
                <td className="px-4 py-3">
                  <p className="font-medium text-[#1F2937]">{String(u.full_name)}</p>
                  <p className="text-xs text-[#6B7280]">{String(u.email)}</p>
                </td>
                <td className="px-4 py-3 text-xs">{roleLabel(String(u.role))}</td>
                <td className="px-4 py-3 font-mono-num text-xs text-[#6B7280]">{formatDate(String(u.created_at))}</td>
                <td className="px-4 py-3 text-xs font-mono-num">{u.approval_status ? String(u.approval_status) : '—'}</td>
                <td className="px-4 py-3 text-right">
                  {Boolean(u.trainer_id) && (
                    <div className="inline-flex gap-2">
                      {u.approval_status !== 'APPROVED' && (
                        <button onClick={() => updateApproval(String(u.trainer_id), 'APPROVED')} className="rounded bg-[#52796F] px-2.5 py-1 text-xs font-medium text-white">Approve</button>
                      )}
                      {u.approval_status !== 'REJECTED' && (
                        <button onClick={() => updateApproval(String(u.trainer_id), 'REJECTED')} className="rounded border border-[#DC2626]/40 px-2.5 py-1 text-xs text-[#DC2626]">Reject</button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminCourseOversightPage: React.FC = () => {
  const [courses, setCourses] = useState<Array<Record<string, unknown>>>([]);
  useEffect(() => {
    apiFetch<{ courses: Array<Record<string, unknown>> }>('/api/admin/courses').then((d) => setCourses(d.courses));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader title="Course Oversight (Read-Only)" subtitle="Administrators monitor course health without gaining Course Creator or Mentor editing authority." />
      <div className="rounded-lg border border-[#E3E0D8] bg-white overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E3E0D8] bg-[#F9F8F6] text-xs text-[#6B7280]">
            <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Cert Mode</th><th className="px-4 py-3 text-right">Enrolled</th><th className="px-4 py-3 text-right">Open Issues</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E3E0D8] font-mono-num">
            {courses.map((c) => (
              <tr key={String(c.id)}>
                <td className="px-4 py-3 text-xs">{String(c.code)}</td>
                <td className="px-4 py-3 font-sans font-medium">{String(c.title)}</td>
                <td className="px-4 py-3 text-xs">{String(c.status)}</td>
                <td className="px-4 py-3 text-xs">{String(c.certificate_mode)}</td>
                <td className="px-4 py-3 text-right">{Number(c.enrollment_count)}</td>
                <td className="px-4 py-3 text-right">{Number(c.open_issues)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// INDEPENDENT COMPETENCY MAPPING (Section 12)
export const AdminCompetencyPage: React.FC = () => {
  const [criteria, setCriteria] = useState<Array<Record<string, unknown>>>([]);
  const [evaluation, setEvaluation] = useState<Record<string, unknown> | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    targetRole: 'COURSE_MENTOR',
    title: '',
    skillsLogic: 'AND',
    skillsText: '',
    qualificationsLogic: 'AND',
    qualificationsText: '',
  });

  const load = () => apiFetch<{ criteria: Array<Record<string, unknown>> }>('/api/admin/competency-criteria').then((d) => setCriteria(d.criteria));
  useEffect(() => { load(); }, []);

  const runEval = async (id: string) => {
    const res = await apiFetch<Record<string, unknown>>(`/api/admin/competency-criteria/${id}/evaluate`);
    setEvaluation(res);
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/competency-criteria', {
      method: 'POST',
      body: JSON.stringify({
        targetRole: form.targetRole,
        title: form.title,
        skillsLogic: form.skillsLogic,
        skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        qualificationsLogic: form.qualificationsLogic,
        qualifications: form.qualificationsText.split(',').map((s) => s.trim()).filter(Boolean),
      }),
    });
    setOpen(false);
    setForm({ targetRole: 'COURSE_MENTOR', title: '', skillsLogic: 'AND', skillsText: '', qualificationsLogic: 'AND', qualificationsText: '' });
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Competency Mapping"
        subtitle="Independent of Trainer Recruitment. Rule: (Skills group satisfied) AND (Qualifications group satisfied). Deterministic matching — no ranking."
        action={
          <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">
            <Plus className="h-3.5 w-3.5" /> Define Criteria
          </button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {criteria.map((c) => (
          <div key={String(c.id)} className="rounded-lg border border-[#E3E0D8] bg-white p-5 space-y-2">
            <p className="font-mono-num text-xs text-[#52796F]">{String(c.target_role)}</p>
            <h3 className="font-display text-base font-semibold text-[#1F2937]">{String(c.title)}</h3>
            <p className="text-xs text-[#6B7280]">Skills ({String(c.skills_logic)}): {(c.skills as string[]).join(', ')}</p>
            <p className="text-xs text-[#6B7280]">Qualifications ({String(c.qualifications_logic)}): {(c.qualifications as string[]).join(', ')}</p>
            <button onClick={() => runEval(String(c.id))} className="mt-2 rounded-md bg-[#2F3E46] px-3.5 py-1.5 text-xs font-medium text-white">
              Evaluate Eligible Accounts
            </button>
          </div>
        ))}
      </div>

      {evaluation && (
        <div className="rounded-lg border border-[#E3E0D8] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">Evaluation Result — {Number(evaluation.qualifyingCount)} Qualifying</h3>
          </div>
          {Boolean(evaluation.warning) && <AlertMessage kind="warning" message={String(evaluation.warning)} />}
          <div className="divide-y divide-[#E3E0D8]">
            {((evaluation.results as Array<Record<string, unknown>>) || []).map((r) => (
              <div key={String(r.userId)} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-medium text-sm text-[#1F2937]">{String(r.fullName)} ({String(r.approvalStatus)})</p>
                  <p className="text-[#6B7280]">Skills: {(r.skills as string[]).join(', ')} · Quals: {(r.qualifications as string[]).join(', ')}</p>
                </div>
                <span className={`inline-flex items-center gap-1 font-semibold ${r.eligible ? 'text-[#52796F]' : 'text-[#DC2626]'}`}>
                  {r.eligible ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                  {r.eligible ? 'Eligible' : 'Does Not Qualify'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Define Eligibility Criteria">
        <form onSubmit={create} className="space-y-3">
          <input required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          <select value={form.targetRole} onChange={(e) => setForm({ ...form, targetRole: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
            <option value="COURSE_MENTOR">COURSE_MENTOR</option>
            <option value="COURSE_CREATOR">COURSE_CREATOR</option>
          </select>
          <div className="grid grid-cols-3 gap-2">
            <select value={form.skillsLogic} onChange={(e) => setForm({ ...form, skillsLogic: e.target.value })} className="rounded-md border border-[#E3E0D8] px-2 py-2 text-xs"><option value="AND">Skills AND</option><option value="OR">Skills OR</option></select>
            <input required placeholder="Comma-separated skills" value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} className="col-span-2 rounded-md border border-[#E3E0D8] px-3 py-2 text-xs" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <select value={form.qualificationsLogic} onChange={(e) => setForm({ ...form, qualificationsLogic: e.target.value })} className="rounded-md border border-[#E3E0D8] px-2 py-2 text-xs"><option value="AND">Quals AND</option><option value="OR">Quals OR</option></select>
            <input required placeholder="Comma-separated qualifications" value={form.qualificationsText} onChange={(e) => setForm({ ...form, qualificationsText: e.target.value })} className="col-span-2 rounded-md border border-[#E3E0D8] px-3 py-2 text-xs" />
          </div>
          <button type="submit" className="rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">Save Criteria</button>
        </form>
      </Modal>
    </div>
  );
};

// SEPARATE TRAINER RECRUITMENT WORKFLOW (Section 13)
export const AdminRecruitmentPage: React.FC = () => {
  const [reqs, setReqs] = useState<Array<Record<string, unknown>>>([]);
  const [courses, setCourses] = useState<Array<Record<string, unknown>>>([]);
  const [candidatesData, setCandidatesData] = useState<Record<string, unknown> | null>(null);
  const [libPreview, setLibPreview] = useState<{ trainer: Record<string, unknown>; items: Array<Record<string, unknown>> } | null>(null);
  const [notice, setNotice] = useState('');
  const [openCreate, setOpenCreate] = useState(false);
  const [form, setForm] = useState({ title: '', courseId: '', role: 'COURSE_MENTOR', skillsText: '', qualsText: '' });

  const load = () => {
    apiFetch<{ requirements: Array<Record<string, unknown>> }>('/api/admin/recruitment').then((d) => setReqs(d.requirements));
    apiFetch<{ courses: Array<Record<string, unknown>> }>('/api/admin/courses').then((d) => setCourses(d.courses));
  };
  useEffect(() => { load(); }, []);

  const viewCandidates = async (id: string) => {
    setCandidatesData(await apiFetch(`/api/admin/recruitment/${id}/candidates`));
  };

  const assign = async (reqId: string, trainerUserId: string, courseId: string) => {
    await apiFetch(`/api/admin/recruitment/${reqId}/assign`, { method: 'POST', body: JSON.stringify({ trainerUserId, courseId }) });
    setNotice('Trainer assigned and persistent notification delivered.');
  };

  const createReq = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/recruitment', {
      method: 'POST',
      body: JSON.stringify({
        title: form.title,
        courseId: form.courseId || null,
        rolesNeeded: [form.role],
        skillsLogic: 'AND',
        skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        qualificationsLogic: 'OR',
        qualifications: form.qualsText.split(',').map((s) => s.trim()).filter(Boolean),
      }),
    });
    setOpenCreate(false);
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trainer Recruitment"
        subtitle="Separate workflow from Competency Mapping. Inspect eligible approved trainers, Trainer Libraries, and Issue Status before final assignment."
        action={
          <button onClick={() => setOpenCreate(true)} className="inline-flex items-center gap-1.5 rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">
            <Plus className="h-3.5 w-3.5" /> New Recruitment Requirement
          </button>
        }
      />
      {notice && <AlertMessage kind="success" message={notice} onDismiss={() => setNotice('')} />}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {reqs.map((r) => (
          <div key={String(r.id)} className="rounded-lg border border-[#E3E0D8] bg-white p-5 space-y-2">
            <p className="font-mono-num text-xs text-[#6B7280]">{String(r.status)} · {String(r.course_code || 'Any course')}</p>
            <h3 className="font-display text-base font-semibold text-[#1F2937]">{String(r.title)}</h3>
            <p className="text-xs text-[#6B7280]">Roles: {(r.rolesNeeded as string[]).join(', ')} · Skills: {(r.skills as string[]).join(', ')}</p>
            <button onClick={() => viewCandidates(String(r.id))} className="rounded-md bg-[#2F3E46] px-3.5 py-1.5 text-xs font-medium text-white">
              Review Candidates & Libraries
            </button>
          </div>
        ))}
      </div>

      {candidatesData && (() => {
        const req = candidatesData.requirement as Record<string, unknown>;
        const cands = (candidatesData.candidates as Array<Record<string, unknown>>) || [];
        return (
          <div className="rounded-lg border border-[#E3E0D8] bg-white p-6 space-y-4">
            <h3 className="font-display text-base font-semibold">Candidates for: {String(req.title)}</h3>
            {Boolean(candidatesData.warning) && <AlertMessage kind="warning" message={String(candidatesData.warning)} />}
            <div className="divide-y divide-[#E3E0D8]">
              {cands.map((cand) => {
                const iss = cand.issueStatus as { open: number; resolved: number };
                return (
                  <div key={String(cand.user_id)} className="py-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-medium text-sm text-[#1F2937]">{String(cand.full_name)} · {String(cand.approval_status)}</p>
                      <p className="text-[#6B7280]">Library items: {Number(cand.libraryCount)} · Issues: {iss.open} open / {iss.resolved} resolved</p>
                      <p className="text-[#6B7280]">Match: {cand.eligible ? 'Eligible' : 'Not eligible'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={async () => setLibPreview(await apiFetch(`/api/library/trainer/${String(cand.user_id)}`))}
                        className="inline-flex items-center gap-1 rounded border border-[#E3E0D8] px-3 py-1.5"
                      >
                        <FolderOpen className="h-3.5 w-3.5" /> View Library
                      </button>
                      {Boolean(cand.canAssign) && Boolean(req.course_id) && (
                        <button
                          onClick={() => assign(String(req.id), String(cand.user_id), String(req.course_id))}
                          className="rounded bg-[#52796F] px-3 py-1.5 font-medium text-white"
                        >
                          Select & Assign
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      <Modal open={Boolean(libPreview)} onClose={() => setLibPreview(null)} title={`Trainer Library — ${String(libPreview?.trainer?.full_name || '')}`}>
        {libPreview && (libPreview.items.length === 0 ? (
          <EmptyBlock title="Library empty" description="No resources uploaded by this trainer yet." />
        ) : (
          <div className="divide-y divide-[#E3E0D8] text-xs">
            {libPreview.items.map((it) => (
              <div key={String(it.id)} className="py-3">
                <p className="font-mono-num text-[#6B7280]">{String(it.section).replace(/_/g, ' ')}</p>
                <p className="font-medium text-sm text-[#1F2937]">{String(it.title)}</p>
                <p className="text-[#6B7280]">{String(it.description)}</p>
              </div>
            ))}
          </div>
        ))}
      </Modal>

      <Modal open={openCreate} onClose={() => setOpenCreate(false)} title="Create Recruitment Requirement">
        <form onSubmit={createReq} className="space-y-3">
          <input required placeholder="Requirement title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          <select value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
            <option value="">Select target course…</option>
            {courses.map((c) => <option key={String(c.id)} value={String(c.id)}>{String(c.code)}: {String(c.title)}</option>)}
          </select>
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
            <option value="COURSE_MENTOR">COURSE_MENTOR</option>
            <option value="COURSE_CREATOR">COURSE_CREATOR</option>
          </select>
          <input required placeholder="Required skills (comma-separated)" value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-xs" />
          <input required placeholder="Qualifications (comma-separated)" value={form.qualsText} onChange={(e) => setForm({ ...form, qualsText: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-xs" />
          <button type="submit" className="rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">Create Requirement</button>
        </form>
      </Modal>
    </div>
  );
};

export const AdminSettingsPage: React.FC = () => {
  const [sla, setSla] = useState<Record<string, number> | null>(null);
  const [settings, setSettings] = useState<Record<string, unknown> | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ config: Record<string, number> }>('/api/admin/sla-config').then((d) => setSla(d.config));
    apiFetch<{ settings: Record<string, unknown> }>('/api/admin/settings').then((d) => setSettings(d.settings));
  }, []);

  const saveSla = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/admin/sla-config', { method: 'PATCH', body: JSON.stringify(sla) });
      setNotice('SLA severity thresholds and resolution voting percentages updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const saveSettings = async () => {
    await apiFetch('/api/admin/settings', { method: 'PATCH', body: JSON.stringify(settings) });
    setNotice('Platform settings saved.');
  };

  if (!sla || !settings) return <LoadingBlock />;

  return (
    <div className="space-y-6">
      <PageHeader title="SLA & Platform Settings" subtitle="Configure volume thresholds (x < y < z), SLA hours, voting ratios, and registration controls." />
      {error && <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />}
      {notice && <AlertMessage kind="success" message={notice} onDismiss={() => setNotice('')} />}

      <form onSubmit={saveSla} className="max-w-2xl rounded-lg border border-[#E3E0D8] bg-white p-6 space-y-4">
        <h3 className="font-display text-base font-semibold">Issue Severity, SLA Durations & Voting Ratios</h3>
        <div className="grid grid-cols-3 gap-3 text-xs">
          {(['threshold_x', 'threshold_y', 'threshold_z'] as const).map((k) => (
            <div key={k}>
              <label className="block mb-1">{k.replace('threshold_', 'Threshold ').toUpperCase()}</label>
              <input type="number" value={sla[k]} onChange={(e) => setSla({ ...sla, [k]: Number(e.target.value) })} className="w-full rounded border border-[#E3E0D8] px-3 py-2 font-mono-num" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {(['normal_hours', 'low_hours', 'medium_hours', 'high_hours'] as const).map((k) => (
            <div key={k}>
              <label className="block mb-1">{k.replace('_hours', '').toUpperCase()} (h)</label>
              <input type="number" value={sla[k]} onChange={(e) => setSla({ ...sla, [k]: Number(e.target.value) })} className="w-full rounded border border-[#E3E0D8] px-3 py-2 font-mono-num" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block mb-1">Required Yes % (p)</label>
            <input type="number" min={1} max={100} value={sla.required_yes_percent} onChange={(e) => setSla({ ...sla, required_yes_percent: Number(e.target.value) })} className="w-full rounded border border-[#E3E0D8] px-3 py-2 font-mono-num" />
          </div>
          <div>
            <label className="block mb-1">Min Response % (m)</label>
            <input type="number" min={1} max={100} value={sla.min_response_percent} onChange={(e) => setSla({ ...sla, min_response_percent: Number(e.target.value) })} className="w-full rounded border border-[#E3E0D8] px-3 py-2 font-mono-num" />
          </div>
        </div>
        <button type="submit" className="rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white">Save SLA Configuration</button>
      </form>

      <div className="max-w-2xl rounded-lg border border-[#E3E0D8] bg-white p-6 space-y-4">
        <h3 className="font-display text-base font-semibold">Platform Controls</h3>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(settings.allow_public_registration)}
            onChange={(e) => setSettings({ ...settings, allow_public_registration: e.target.checked ? 1 : 0 })}
          />
          Allow public account registration
        </label>
        <div className="text-xs max-w-xs">
          <label className="block mb-1">Archived Course Retention (days)</label>
          <input
            type="number"
            value={Number(settings.retention_days_archived || 365)}
            onChange={(e) => setSettings({ ...settings, retention_days_archived: Number(e.target.value) })}
            className="w-full rounded border border-[#E3E0D8] px-3 py-2 font-mono-num"
          />
        </div>
        <button onClick={saveSettings} className="rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">Save Platform Settings</button>
      </div>
    </div>
  );
};
