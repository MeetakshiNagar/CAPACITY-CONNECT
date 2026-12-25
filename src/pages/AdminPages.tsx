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

// UNIFIED COMPETENCY MAPPING & TRAINER RECRUITMENT (Sections 12, 13 & 14)
// Keeps Competency Mapping and Trainer Recruitment conceptually distinct inside one workflow.
type TrainerRoleFilter = 'BOTH' | 'COURSE_CREATOR' | 'COURSE_MENTOR';
type EligibilityFilter = 'ALL' | 'ELIGIBLE' | 'INELIGIBLE';

export const AdminCompetencyPage: React.FC = () => {
  const [roleFilter, setRoleFilter] = useState<TrainerRoleFilter>('BOTH');
  const [eligibilityFilter, setEligibilityFilter] = useState<EligibilityFilter>('ALL');
  const [criteria, setCriteria] = useState<Array<Record<string, unknown>>>([]);
  const [reqs, setReqs] = useState<Array<Record<string, unknown>>>([]);
  const [courses, setCourses] = useState<Array<Record<string, unknown>>>([]);
  const [selectedCriteriaId, setSelectedCriteriaId] = useState<string>('');
  const [activeMode, setActiveMode] = useState<'CRITERIA' | 'REQUIREMENT' | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [evaluation, setEvaluation] = useState<Record<string, unknown> | null>(null);
  const [loadingEval, setLoadingEval] = useState(false);

  const [libPreview, setLibPreview] = useState<{
    trainer: Record<string, unknown>;
    sections: string[];
    items: Array<Record<string, unknown>>;
    readOnly?: boolean;
  } | null>(null);
  const [libSection, setLibSection] = useState<string>('ALL');

  const [openCriteria, setOpenCriteria] = useState(false);
  const [openReq, setOpenReq] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [criteriaForm, setCriteriaForm] = useState({
    targetRole: 'BOTH',
    title: '',
    skillsLogic: 'AND',
    skillsText: '',
    qualificationsLogic: 'AND',
    qualificationsText: '',
  });
  const [reqForm, setReqForm] = useState({
    title: '',
    courseId: '',
    role: 'BOTH',
    skillsLogic: 'AND',
    skillsText: '',
    qualificationsLogic: 'OR',
    qualsText: '',
  });

  const loadAll = async () => {
    const [critRes, reqRes, crsRes] = await Promise.all([
      apiFetch<{ criteria: Array<Record<string, unknown>> }>('/api/admin/competency-criteria'),
      apiFetch<{ requirements: Array<Record<string, unknown>> }>('/api/admin/recruitment'),
      apiFetch<{ courses: Array<Record<string, unknown>> }>('/api/admin/courses'),
    ]);
    setCriteria(critRes.criteria);
    setReqs(reqRes.requirements);
    setCourses(crsRes.courses);
    if (!selectedCourseId && crsRes.courses.length > 0) {
      setSelectedCourseId(String(crsRes.courses[0].id));
    }
    if (!selectedCriteriaId && critRes.criteria.length > 0) {
      setSelectedCriteriaId(String(critRes.criteria[0].id));
    }
  };

  useEffect(() => {
    loadAll().catch((e) => setError(e instanceof Error ? e.message : 'Unable to load governance data.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runCriteriaEval = async (id: string, rf: TrainerRoleFilter = roleFilter) => {
    setError('');
    setNotice('');
    setLoadingEval(true);
    try {
      const res = await apiFetch<Record<string, unknown>>(
        `/api/admin/competency-criteria/${id}/evaluate?roleFilter=${rf}`
      );
      setActiveMode('CRITERIA');
      setSelectedCriteriaId(id);
      setEligibilityFilter('ALL');
      setEvaluation({ ...res, sourceId: id, sourceKind: 'CRITERIA', list: res.results });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Evaluation failed.');
    } finally {
      setLoadingEval(false);
    }
  };

  const runRequirementEval = async (reqId: string) => {
    setError('');
    setNotice('');
    setLoadingEval(true);
    try {
      const res = await apiFetch<Record<string, unknown>>(
        `/api/admin/recruitment/${reqId}/candidates`
      );
      const reqObj = res.requirement as Record<string, unknown>;
      if (reqObj?.course_id) {
        setSelectedCourseId(String(reqObj.course_id));
      }
      const normalized = ((res.candidates as Array<Record<string, unknown>>) || []).map((c) => ({
        userId: c.user_id,
        trainerId: c.trainer_id,
        role: c.role,
        fullName: c.full_name,
        email: c.email,
        designation: c.designation,
        department: c.department,
        yearsExp: c.years_exp,
        approvalStatus: c.approval_status,
        skills: c.skills,
        qualifications: c.qualifications,
        libraryCount: c.libraryCount,
        issueStatus: c.issueStatus,
        eligible: c.eligible,
        skillsResult: c.skillsResult,
        qualificationsResult: c.qualificationsResult,
        missingCriteriaReasons: c.missingCriteriaReasons,
        ineligibilityReasons: c.ineligibilityReasons,
        canAssign: c.canAssign,
      }));
      setActiveMode('REQUIREMENT');
      setEligibilityFilter('ALL');
      setEvaluation({
        ...res,
        sourceId: reqId,
        sourceKind: 'REQUIREMENT',
        title: reqObj.title,
        list: normalized,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to evaluate requirement candidates.');
    } finally {
      setLoadingEval(false);
    }
  };

  // Re-evaluate automatically when trainer type changes during an active criteria run
  const handleRoleFilterChange = (rf: TrainerRoleFilter) => {
    setRoleFilter(rf);
    if (activeMode === 'CRITERIA' && selectedCriteriaId) {
      runCriteriaEval(selectedCriteriaId, rf);
    }
  };

  const inspectLibrary = async (trainerUserId: string) => {
    setError('');
    try {
      const res = await apiFetch<{
        trainer: Record<string, unknown>;
        sections: string[];
        items: Array<Record<string, unknown>>;
        readOnly?: boolean;
      }>(`/api/library/trainer/${trainerUserId}`);
      setLibSection('ALL');
      setLibPreview(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to inspect trainer library.');
    }
  };

  const recruitAndAssign = async (trainerUserId: string, trainerName: string) => {
    setError('');
    setNotice('');
    if (!evaluation) return;
    if (!selectedCourseId) {
      setError('Select a target course before assigning a trainer.');
      return;
    }
    try {
      if (evaluation.sourceKind === 'REQUIREMENT') {
        await apiFetch(`/api/admin/recruitment/${String(evaluation.sourceId)}/assign`, {
          method: 'POST',
          body: JSON.stringify({ trainerUserId, courseId: selectedCourseId }),
        });
      } else {
        await apiFetch(`/api/admin/competency-criteria/${String(evaluation.sourceId)}/assign`, {
          method: 'POST',
          body: JSON.stringify({ trainerUserId, courseId: selectedCourseId, roleFilter }),
        });
      }
      const courseTitle = courses.find((c) => String(c.id) === selectedCourseId)?.title || 'selected course';
      setNotice(`${trainerName} recruited and assigned to ${String(courseTitle)}. Notification sent.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Assignment rejected by server.');
    }
  };

  const createCriteria = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/admin/competency-criteria', {
        method: 'POST',
        body: JSON.stringify({
          targetRole: criteriaForm.targetRole,
          title: criteriaForm.title,
          skillsLogic: criteriaForm.skillsLogic,
          skills: criteriaForm.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
          qualificationsLogic: criteriaForm.qualificationsLogic,
          qualifications: criteriaForm.qualificationsText.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      setOpenCriteria(false);
      setCriteriaForm({ targetRole: 'BOTH', title: '', skillsLogic: 'AND', skillsText: '', qualificationsLogic: 'AND', qualificationsText: '' });
      setNotice('Competency criteria saved.');
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save criteria.');
    }
  };

  const createRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const rolesNeeded =
        reqForm.role === 'BOTH' ? ['COURSE_CREATOR', 'COURSE_MENTOR'] : [reqForm.role];
      await apiFetch('/api/admin/recruitment', {
        method: 'POST',
        body: JSON.stringify({
          title: reqForm.title,
          courseId: reqForm.courseId || null,
          rolesNeeded,
          skillsLogic: reqForm.skillsLogic,
          skills: reqForm.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
          qualificationsLogic: reqForm.qualificationsLogic,
          qualifications: reqForm.qualsText.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      setOpenReq(false);
      setReqForm({ title: '', courseId: '', role: 'BOTH', skillsLogic: 'AND', skillsText: '', qualificationsLogic: 'OR', qualsText: '' });
      setNotice('Recruitment requirement created.');
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create requirement.');
    }
  };

  const evalList = (evaluation?.list as Array<Record<string, unknown>>) || [];
  const eligibleCount = evalList.filter((c) => Boolean(c.eligible)).length;
  const ineligibleCount = evalList.length - eligibleCount;
  const visibleCandidates = evalList.filter((c) => {
    if (eligibilityFilter === 'ELIGIBLE') return Boolean(c.eligible);
    if (eligibilityFilter === 'INELIGIBLE') return !c.eligible;
    return true;
  });

  const libVisibleItems = libPreview
    ? (libSection === 'ALL' ? libPreview.items : libPreview.items.filter((i) => i.section === libSection))
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Competency Mapping & Trainer Recruitment"
        subtitle="Unified workflow keeping deterministic competency evaluation and final trainer recruitment distinct. Zero ranking, zero auto-relaxation."
        action={
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setOpenCriteria(true)} className="inline-flex items-center gap-1.5 rounded-md border border-[#E3E0D8] bg-white px-3.5 py-2 text-xs font-medium text-[#2F3E46] hover:bg-[#F2F0EC]">
              <Plus className="h-3.5 w-3.5" /> Define Criteria
            </button>
            <button onClick={() => setOpenReq(true)} className="inline-flex items-center gap-1.5 rounded-md bg-[#C05621] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#9C4217]">
              <Plus className="h-3.5 w-3.5" /> New Recruitment Req
            </button>
          </div>
        }
      />

      {error && <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />}
      {notice && <AlertMessage kind="success" message={notice} onDismiss={() => setNotice('')} />}

      {/* Step 1: Trainer Type Selection */}
      <div className="rounded-lg border border-[#E3E0D8] bg-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#2F3E46] uppercase tracking-wider">Step 1 · Trainer Type Scope</p>
          <p className="mt-0.5 text-xs text-[#6B7280]">Choose whether competency mapping evaluates Course Creators, Course Mentors, or both roles together.</p>
        </div>
        <div className="inline-flex flex-wrap gap-1 rounded-md border border-[#E3E0D8] bg-[#F9F8F6] p-1">
          {(
            [
              ['COURSE_CREATOR', 'Course Creator'],
              ['COURSE_MENTOR', 'Course Mentor'],
              ['BOTH', 'Both'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => handleRoleFilterChange(val)}
              className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors ${
                roleFilter === val ? 'bg-[#2F3E46] text-white' : 'text-[#6B7280] hover:text-[#1F2937]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Step 2: Two Distinct Concepts Side-by-Side (Competency Criteria vs Recruitment Requirements) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="space-y-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#1F2937]">Step 2A · Competency Mapping Criteria</h2>
            <p className="text-xs text-[#6B7280]">Deterministic rule: (Skills group satisfied) AND (Qualifications group satisfied).</p>
          </div>
          <div className="space-y-3">
            {criteria.length === 0 ? (
              <EmptyBlock title="No criteria defined" description="Create competency criteria to evaluate candidates." />
            ) : (
              criteria.map((c) => {
                const isSelected = evaluation?.sourceKind === 'CRITERIA' && evaluation?.sourceId === c.id;
                return (
                  <div key={String(c.id)} className={`rounded-lg border p-4 space-y-2 transition-colors ${isSelected ? 'border-[#2F3E46] bg-[#E9F0EE]/40' : 'border-[#E3E0D8] bg-white'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono-num text-[11px] text-[#52796F]">Target: {String(c.target_role)}</p>
                        <h3 className="font-display text-sm font-semibold text-[#1F2937]">{String(c.title)}</h3>
                      </div>
                      <button
                        onClick={() => runCriteriaEval(String(c.id), roleFilter)}
                        className="shrink-0 rounded-md bg-[#2F3E46] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1F2937]"
                      >
                        Run Mapping
                      </button>
                    </div>
                    <p className="text-xs text-[#6B7280]">
                      <strong className="text-[#1F2937]">Skills ({String(c.skills_logic)}):</strong> {(c.skills as string[]).join(', ')}
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      <strong className="text-[#1F2937]">Qualifications ({String(c.qualifications_logic)}):</strong> {(c.qualifications as string[]).join(', ')}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#1F2937]">Step 2B · Course Recruitment Requirements</h2>
            <p className="text-xs text-[#6B7280]">Course-specific openings with dedicated role and criteria requirements.</p>
          </div>
          <div className="space-y-3">
            {reqs.length === 0 ? (
              <EmptyBlock title="No open requirements" description="Create a course recruitment requirement to track openings." />
            ) : (
              reqs.map((r) => {
                const isSelected = evaluation?.sourceKind === 'REQUIREMENT' && evaluation?.sourceId === r.id;
                return (
                  <div key={String(r.id)} className={`rounded-lg border p-4 space-y-2 transition-colors ${isSelected ? 'border-[#C05621] bg-[#C05621]/5' : 'border-[#E3E0D8] bg-white'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono-num text-[11px] text-[#C05621]">{String(r.status)} · {String(r.course_code || 'Any course')}</p>
                        <h3 className="font-display text-sm font-semibold text-[#1F2937]">{String(r.title)}</h3>
                      </div>
                      <button
                        onClick={() => runRequirementEval(String(r.id))}
                        className="shrink-0 rounded-md bg-[#C05621] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#9C4217]"
                      >
                        Review Pool
                      </button>
                    </div>
                    <p className="text-xs text-[#6B7280]">
                      <strong className="text-[#1F2937]">Roles:</strong> {(r.rolesNeeded as string[]).join(', ')} · <strong className="text-[#1F2937]">Skills ({String(r.skills_logic)}):</strong> {(r.skills as string[]).join(', ')}
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      <strong className="text-[#1F2937]">Qualifications ({String(r.qualifications_logic)}):</strong> {(r.qualifications as string[]).join(', ')}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Step 3, 4 & 5: Candidate Pool, Eligibility Filters, Library Inspection & Direct Assignment */}
      {loadingEval ? (
        <LoadingBlock label="Evaluating candidates deterministically…" />
      ) : evaluation ? (
        <div className="rounded-lg border border-[#E3E0D8] bg-white p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#E3E0D8] pb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52796F]">
                Step 3–5 · {evaluation.sourceKind === 'REQUIREMENT' ? 'Recruitment Pool' : `Competency Mapping · ${String(evaluation.roleFilter || roleFilter)}`}
              </p>
              <h3 className="mt-0.5 font-display text-lg font-semibold text-[#1F2937]">
                {String((evaluation.criteria as Record<string, unknown> | undefined)?.title || evaluation.title || 'Candidate Evaluation')}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs text-[#6B7280]">Target course for assignment:</label>
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="rounded-md border border-[#E3E0D8] bg-white px-3 py-1.5 text-xs text-[#1F2937]"
              >
                <option value="">Select course…</option>
                {courses.map((crs) => (
                  <option key={String(crs.id)} value={String(crs.id)}>
                    {String(crs.code)}: {String(crs.title)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {Boolean(evaluation.warning) && <AlertMessage kind="warning" message={String(evaluation.warning)} />}

          {/* Eligibility Filter Bar */}
          <div className="inline-flex flex-wrap gap-1 rounded-md border border-[#E3E0D8] bg-[#F9F8F6] p-1">
            {(
              [
                ['ALL', `All Candidates (${evalList.length})`],
                ['ELIGIBLE', `Eligible Candidates (${eligibleCount})`],
                ['INELIGIBLE', `Ineligible Candidates (${ineligibleCount})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setEligibilityFilter(k)}
                className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  eligibilityFilter === k ? 'bg-[#2F3E46] text-white' : 'text-[#6B7280] hover:text-[#1F2937]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {visibleCandidates.length === 0 ? (
            <EmptyBlock
              title="No candidates match this filter"
              description="Switch the eligibility filter or trainer type scope above to inspect other candidates."
            />
          ) : (
            <div className="divide-y divide-[#E3E0D8]">
              {visibleCandidates.map((cand) => {
                const isEligible = Boolean(cand.eligible);
                const canAssign = Boolean(cand.canAssign);
                const iss = (cand.issueStatus as { open: number; resolved: number }) || { open: 0, resolved: 0 };
                const missingReasons = (cand.missingCriteriaReasons as string[]) || [];
                const skillsRes = cand.skillsResult as { satisfied: boolean; matched: string[]; missing: string[] } | undefined;
                const qualsRes = cand.qualificationsResult as { satisfied: boolean; matched: string[]; missing: string[] } | undefined;

                return (
                  <div key={String(cand.userId)} className="py-5 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                    <div className="space-y-2 max-w-3xl">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <p className="font-display text-base font-semibold text-[#1F2937]">{String(cand.fullName)}</p>
                        <span className="font-mono-num text-[11px] text-[#6B7280]">{roleLabel(String(cand.role))}</span>
                        <span className={`font-mono-num text-[11px] font-medium ${cand.approvalStatus === 'APPROVED' ? 'text-[#52796F]' : 'text-[#D97706]'}`}>
                          · {String(cand.approvalStatus)}
                        </span>
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold ${isEligible ? 'text-[#52796F]' : 'text-[#DC2626]'}`}>
                          {isEligible ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                          {isEligible ? 'Eligible' : 'Ineligible'}
                        </span>
                      </div>

                      <p className="text-xs text-[#6B7280]">
                        {String(cand.designation || 'Trainer')} {cand.department ? `· ${String(cand.department)}` : ''} · {Number(cand.yearsExp || 0)} yrs exp · Library: <strong className="text-[#1F2937]">{Number(cand.libraryCount || 0)} items</strong> · Issues: <strong className="text-[#1F2937]">{iss.open} open</strong> / {iss.resolved} resolved
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div className="rounded bg-[#F9F8F6] px-3 py-2">
                          <span className="font-semibold text-[#2F3E46]">Skills: </span>
                          <span className="text-[#1F2937]">{((cand.skills as string[]) || []).join(', ') || 'None listed'}</span>
                          {skillsRes && !skillsRes.satisfied && (
                            <p className="mt-1 text-[#DC2626]">Missing: {skillsRes.missing.join(', ')}</p>
                          )}
                        </div>
                        <div className="rounded bg-[#F9F8F6] px-3 py-2">
                          <span className="font-semibold text-[#2F3E46]">Qualifications: </span>
                          <span className="text-[#1F2937]">{((cand.qualifications as string[]) || []).join(', ') || 'None listed'}</span>
                          {qualsRes && !qualsRes.satisfied && (
                            <p className="mt-1 text-[#DC2626]">Missing: {qualsRes.missing.join(', ')}</p>
                          )}
                        </div>
                      </div>

                      {!isEligible && missingReasons.length > 0 && (
                        <div className="rounded border border-[#DC2626]/25 bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                          <strong>Why ineligible:</strong> {missingReasons.join(' · ')}
                        </div>
                      )}
                      {isEligible && cand.approvalStatus !== 'APPROVED' && (
                        <div className="rounded border border-[#D97706]/30 bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                          Meets competency criteria, but account status is <strong>{String(cand.approvalStatus)}</strong>. Approve the trainer account in Users & Approvals before assignment.
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap lg:flex-col items-stretch lg:items-end gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => inspectLibrary(String(cand.userId))}
                        className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E3E0D8] bg-white px-3.5 py-2 text-xs font-medium text-[#2F3E46] hover:bg-[#F9F8F6]"
                      >
                        <FolderOpen className="h-3.5 w-3.5" /> View Trainer Library
                      </button>

                      {canAssign ? (
                        <button
                          type="button"
                          onClick={() => recruitAndAssign(String(cand.userId), String(cand.fullName))}
                          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#52796F] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#416159]"
                        >
                          Select & Assign to Course
                        </button>
                      ) : (
                        <span className="text-right text-[11px] text-[#6B7280] px-1">
                          {!isEligible ? 'Not selectable (ineligible)' : 'Not selectable (awaiting approval)'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-[#E3E0D8] bg-white p-8 text-center">
          <p className="font-display text-base font-semibold text-[#2F3E46]">Ready to evaluate candidates</p>
          <p className="mt-1 text-xs text-[#6B7280]">
            Choose a trainer type in Step 1, then click <strong>Run Mapping</strong> on a competency criteria card or <strong>Review Pool</strong> on a recruitment requirement.
          </p>
        </div>
      )}

      {/* Read-Only Trainer Library Inspection Modal (ALL eligible & ineligible Creators & Mentors) */}
      <Modal
        open={Boolean(libPreview)}
        onClose={() => setLibPreview(null)}
        title={`Trainer Library (Read-Only) — ${String(libPreview?.trainer?.full_name || '')}`}
        maxWidth="max-w-3xl"
      >
        {libPreview && (
          <div className="space-y-4">
            <div className="rounded-md bg-[#F9F8F6] px-4 py-3 text-xs text-[#6B7280] flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium text-[#1F2937]">
                  {roleLabel(String(libPreview.trainer.role))} · {String(libPreview.trainer.designation || 'Trainer')}
                </p>
                <p>{String(libPreview.trainer.email)} · Status: {String(libPreview.trainer.approval_status || 'N/A')}</p>
              </div>
              <span className="font-mono-num text-[11px] text-[#2F3E46]">Admin Read-Only Inspection</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['ALL', ...libPreview.sections].map((sec) => {
                const count = sec === 'ALL' ? libPreview.items.length : libPreview.items.filter((i) => i.section === sec).length;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setLibSection(sec)}
                    className={`rounded border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                      libSection === sec ? 'border-[#2F3E46] bg-[#2F3E46] text-white' : 'border-[#E3E0D8] bg-white text-[#6B7280]'
                    }`}
                  >
                    {sec === 'ALL' ? `All (${count})` : `${sec.replace(/_/g, ' ')} (${count})`}
                  </button>
                );
              })}
            </div>

            {libVisibleItems.length === 0 ? (
              <EmptyBlock title="No resources in this section" description="This trainer has not added any items here yet." />
            ) : (
              <div className="divide-y divide-[#E3E0D8] text-xs max-h-96 overflow-y-auto pr-1">
                {libVisibleItems.map((it) => (
                  <div key={String(it.id)} className="py-3 space-y-1">
                    <p className="font-mono-num text-[11px] text-[#6B7280]">
                      {String(it.section).replace(/_/g, ' ')} · Uploaded {formatDate(String(it.uploaded_at))}
                    </p>
                    <p className="font-medium text-sm text-[#1F2937]">{String(it.title)}</p>
                    {Boolean(it.description) && <p className="text-[#6B7280]">{String(it.description)}</p>}
                    <div className="flex flex-wrap gap-4 pt-1">
                      {Boolean(it.resource_url) && (
                        <a href={String(it.resource_url)} target="_blank" rel="noreferrer" className="font-medium text-[#C05621] hover:underline">
                          Open External Resource
                        </a>
                      )}
                      {Boolean(it.stored_file) && (
                        <a href={`/api/library/files/${String(it.id)}`} className="font-medium text-[#2F3E46] hover:underline">
                          Download {String(it.original_name || 'file')}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={openCriteria} onClose={() => setOpenCriteria(false)} title="Define Competency Criteria">
        <form onSubmit={createCriteria} className="space-y-3">
          <input required placeholder="Criteria title" value={criteriaForm.title} onChange={(e) => setCriteriaForm({ ...criteriaForm, title: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          <select value={criteriaForm.targetRole} onChange={(e) => setCriteriaForm({ ...criteriaForm, targetRole: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
            <option value="BOTH">Both (Creator & Mentor)</option>
            <option value="COURSE_MENTOR">COURSE_MENTOR</option>
            <option value="COURSE_CREATOR">COURSE_CREATOR</option>
          </select>
          <div className="grid grid-cols-3 gap-2">
            <select value={criteriaForm.skillsLogic} onChange={(e) => setCriteriaForm({ ...criteriaForm, skillsLogic: e.target.value })} className="rounded-md border border-[#E3E0D8] px-2 py-2 text-xs"><option value="AND">Skills AND</option><option value="OR">Skills OR</option></select>
            <input required placeholder="Comma-separated skills" value={criteriaForm.skillsText} onChange={(e) => setCriteriaForm({ ...criteriaForm, skillsText: e.target.value })} className="col-span-2 rounded-md border border-[#E3E0D8] px-3 py-2 text-xs" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <select value={criteriaForm.qualificationsLogic} onChange={(e) => setCriteriaForm({ ...criteriaForm, qualificationsLogic: e.target.value })} className="rounded-md border border-[#E3E0D8] px-2 py-2 text-xs"><option value="AND">Quals AND</option><option value="OR">Quals OR</option></select>
            <input required placeholder="Comma-separated qualifications" value={criteriaForm.qualificationsText} onChange={(e) => setCriteriaForm({ ...criteriaForm, qualificationsText: e.target.value })} className="col-span-2 rounded-md border border-[#E3E0D8] px-3 py-2 text-xs" />
          </div>
          <button type="submit" className="rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white">Save Criteria</button>
        </form>
      </Modal>

      <Modal open={openReq} onClose={() => setOpenReq(false)} title="Create Recruitment Requirement">
        <form onSubmit={createRequirement} className="space-y-3">
          <input required placeholder="Requirement title" value={reqForm.title} onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          <select value={reqForm.courseId} onChange={(e) => setReqForm({ ...reqForm, courseId: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
            <option value="">Select target course (optional)…</option>
            {courses.map((c) => <option key={String(c.id)} value={String(c.id)}>{String(c.code)}: {String(c.title)}</option>)}
          </select>
          <select value={reqForm.role} onChange={(e) => setReqForm({ ...reqForm, role: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
            <option value="BOTH">Both (Creator & Mentor)</option>
            <option value="COURSE_MENTOR">COURSE_MENTOR</option>
            <option value="COURSE_CREATOR">COURSE_CREATOR</option>
          </select>
          <div className="grid grid-cols-3 gap-2">
            <select value={reqForm.skillsLogic} onChange={(e) => setReqForm({ ...reqForm, skillsLogic: e.target.value })} className="rounded-md border border-[#E3E0D8] px-2 py-2 text-xs"><option value="AND">Skills AND</option><option value="OR">Skills OR</option></select>
            <input required placeholder="Required skills (comma-separated)" value={reqForm.skillsText} onChange={(e) => setReqForm({ ...reqForm, skillsText: e.target.value })} className="col-span-2 rounded-md border border-[#E3E0D8] px-3 py-2 text-xs" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <select value={reqForm.qualificationsLogic} onChange={(e) => setReqForm({ ...reqForm, qualificationsLogic: e.target.value })} className="rounded-md border border-[#E3E0D8] px-2 py-2 text-xs"><option value="AND">Quals AND</option><option value="OR">Quals OR</option></select>
            <input required placeholder="Qualifications (comma-separated)" value={reqForm.qualsText} onChange={(e) => setReqForm({ ...reqForm, qualsText: e.target.value })} className="col-span-2 rounded-md border border-[#E3E0D8] px-3 py-2 text-xs" />
          </div>
          <button type="submit" className="rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">Create Requirement</button>
        </form>
      </Modal>
    </div>
  );
};

// Backwards-compatible export alias pointing to unified section
export const AdminRecruitmentPage: React.FC = AdminCompetencyPage;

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
