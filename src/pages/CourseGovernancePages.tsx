import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Plus, Upload } from 'lucide-react';
import { apiFetch, formatDateTime } from '../lib/api';
import { AlertMessage, EmptyBlock, LoadingBlock, Modal, PageHeader } from '../components/SharedUI';
import { useAuth } from '../context/AuthContext';
import { CourseLiveClassesPanel } from '../components/CourseLiveClassesPanel';

export const ManagedCoursesListPage: React.FC = () => {
  const { user } = useAuth();
  const isCreator = user?.role === 'COURSE_CREATOR';
  const [courses, setCourses] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [openCreate, setOpenCreate] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    code: '',
    title: '',
    description: '',
    category: 'Synoptic Meteorology',
    difficulty: 'Foundational',
    objectives: '',
    prerequisites: 'None',
    certificateMode: 'AUTO',
    gatePassingPercent: 60,
    status: 'PUBLISHED',
  });

  const load = async () => {
    setLoading(true);
    try {
      const d = await apiFetch<{ courses: Array<Record<string, unknown>> }>('/api/courses/managed');
      setCourses(d.courses);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/courses', { method: 'POST', body: JSON.stringify(form) });
      setOpenCreate(false);
      setForm({ code: '', title: '', description: '', category: 'Synoptic Meteorology', difficulty: 'Foundational', objectives: '', prerequisites: 'None', certificateMode: 'AUTO', gatePassingPercent: 60, status: 'PUBLISHED' });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create course.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isCreator ? 'My Created Courses' : 'Assigned Courses'}
        subtitle={
          isCreator
            ? 'Govern course identity, Mentor assignments, gate passing criteria, certificate mode, and proposal approvals.'
            : 'Author modules in draft, explicitly publish them, manage teaching content, deadlines, and proposals.'
        }
        action={
          isCreator ? (
            <button onClick={() => setOpenCreate(true)} className="inline-flex items-center gap-1.5 rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white hover:bg-[#9C4217]">
              <Plus className="h-3.5 w-3.5" /> Create Course
            </button>
          ) : undefined
        }
      />

      {error && <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />}

      {loading ? (
        <LoadingBlock />
      ) : courses.length === 0 ? (
        <EmptyBlock title="No courses assigned" description={isCreator ? 'Create your first course to get started.' : 'Wait for a Course Creator or Admin to assign you.'} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {courses.map((c) => (
            <div key={String(c.id)} className="rounded-lg border border-[#E3E0D8] bg-white p-6 space-y-3">
              <p className="font-mono-num text-xs text-[#6B7280]">
                {String(c.code)} · {String(c.status)} · {String(c.certificate_mode)} · Gate {Number(c.gate_passing_percent)}%
              </p>
              <h3 className="font-display text-lg font-semibold text-[#1F2937]">{String(c.title)}</h3>
              <p className="text-sm text-[#6B7280] line-clamp-2">{String(c.description)}</p>
              <p className="font-mono-num text-xs text-[#6B7280]">
                {Number(c.enrollment_count)} enrolled · {Number(c.published_modules)} published / {Number(c.draft_modules)} draft · {Number(c.pending_proposals)} pending proposals
              </p>
              <div className="pt-2">
                <Link
                  to={`/${isCreator ? 'creator' : 'mentor'}/course/${String(c.id)}`}
                  className="inline-flex rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white hover:bg-[#243036]"
                >
                  {isCreator ? 'Manage Course Governance' : 'Open Teaching Studio'}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={openCreate} onClose={() => setOpenCreate(false)} title="Create New Course" maxWidth="max-w-2xl">
        <form onSubmit={createCourse} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Course Code</label>
              <input required placeholder="IMD-301" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm font-mono-num" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Course Title</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Difficulty</label>
              <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
                <option>Foundational</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Description (optional)</label>
            <textarea rows={3} placeholder="Optional course summary…" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Learning Objectives</label>
            <textarea required rows={2} value={form.objectives} onChange={(e) => setForm({ ...form, objectives: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Gate Pass (%)</label>
              <input type="number" min={1} max={100} value={form.gatePassingPercent} onChange={(e) => setForm({ ...form, gatePassingPercent: Number(e.target.value) })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Certificate Mode</label>
              <select value={form.certificateMode} onChange={(e) => setForm({ ...form, certificateMode: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
                <option value="AUTO">AUTO (PDF + QR)</option>
                <option value="EXTERNAL_UPLOAD">EXTERNAL_UPLOAD</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Prerequisites</label>
              <input value={form.prerequisites} onChange={(e) => setForm({ ...form, prerequisites: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpenCreate(false)} className="rounded-md border border-[#E3E0D8] px-4 py-2 text-xs font-medium">Cancel</button>
            <button type="submit" className="rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">Create Course</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

// Detailed Course Governance (Creator) OR Teaching Studio (Mentor)
export const CourseManageDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const isCreator = user?.role === 'COURSE_CREATOR';

  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [perf, setPerf] = useState<{ trainees: Array<Record<string, unknown>>; mentors: Array<Record<string, unknown>> } | null>(null);
  const [availMentors, setAvailMentors] = useState<Array<Record<string, unknown>>>([]);
  const [history, setHistory] = useState<{ contentHistory: Array<Record<string, unknown>>; removedContent: Array<Record<string, unknown>> } | null>(null);
  const [certData, setCertData] = useState<{ certificates: Array<Record<string, unknown>>; eligibleTrainees: Array<Record<string, unknown>> } | null>(null);
  const [tab, setTab] = useState<'modules' | 'live' | 'settings' | 'mentors' | 'performance' | 'history' | 'certs' | 'comms'>('modules');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Settings state (Creator only)
  const [settingsForm, setSettingsForm] = useState({ gatePassingPercent: 60, certificateMode: 'AUTO', status: 'PUBLISHED', description: '', objectives: '' });
  // Mentor create draft module modal
  const [newModModal, setNewModModal] = useState(false);
  const [modForm, setModForm] = useState({ title: '', description: '', objectives: '' });
  // Mentor proposal modal
  const [propModal, setPropModal] = useState<{ moduleId: string; contentType: string; contentId: string; title: string; action: 'EDIT' | 'REPLACE' | 'REMOVE' } | null>(null);
  const [propTitle, setPropTitle] = useState('');
  const [propReason, setPropReason] = useState('');
  // Creator edit published module meta
  const [editModMeta, setEditModMeta] = useState<Record<string, unknown> | null>(null);
  // Mentor add content quick modal
  const [addItemModal, setAddItemModal] = useState<{ moduleId: string; kind: 'VIDEO' | 'MATERIAL' } | null>(null);
  const [addItemForm, setAddItemForm] = useState({ title: '', description: '', url: 'https://', contentText: '' });
  // Announcements
  const [annForm, setAnnForm] = useState({ title: '', body: '', visibility: 'EVERYONE' });
  const [announcements, setAnnouncements] = useState<Array<Record<string, unknown>>>([]);
  // Deadline update modal
  const [deadlineModal, setDeadlineModal] = useState<{ type: 'EXERCISE' | 'TEST'; id: string; title: string; enabled: boolean; at: string } | null>(null);
  // External certificate upload
  const [certTraineeId, setCertTraineeId] = useState('');
  const [certFile, setCertFile] = useState<File | null>(null);

  const load = async () => {
    if (!id) return;
    try {
      const res = await apiFetch<Record<string, unknown>>(`/api/courses/${id}/details`);
      setData(res);
      const c = res.course as Record<string, unknown>;
      setSettingsForm({
        gatePassingPercent: Number(c.gate_passing_percent),
        certificateMode: String(c.certificate_mode),
        status: String(c.status),
        description: String(c.description),
        objectives: String(c.objectives),
      });
      apiFetch<typeof history>(`/api/courses/${id}/history`).then(setHistory).catch(() => {});
      apiFetch<typeof certData>(`/api/certificates/course/${id}`).then(setCertData).catch(() => {});
      apiFetch<{ announcements: Array<Record<string, unknown>> }>(`/api/courses/${id}/announcements`).then((a) => setAnnouncements(a.announcements)).catch(() => {});
      if (isCreator) {
        apiFetch<typeof perf>(`/api/courses/${id}/performance`).then(setPerf).catch(() => {});
        apiFetch<{ mentors: Array<Record<string, unknown>> }>(`/api/courses/${id}/mentors/available`).then((m) => setAvailMentors(m.mentors)).catch(() => {});
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load course.');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    try {
      const res = await apiFetch<{ note?: string }>(`/api/courses/${id}`, { method: 'PATCH', body: JSON.stringify(settingsForm) });
      setNotice(res.note || 'Course governance settings updated.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const assignMentor = async (mentorId: string) => {
    if (!id) return;
    try {
      await apiFetch(`/api/courses/${id}/mentors`, { method: 'POST', body: JSON.stringify({ mentorId }) });
      setNotice('Mentor assigned and notified.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assignment failed.');
    }
  };

  const removeMentor = async (mentorId: string) => {
    if (!id) return;
    await apiFetch(`/api/courses/${id}/mentors/${mentorId}`, { method: 'DELETE' });
    setNotice('Mentor unassigned.');
    load();
  };

  const createDraftModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    try {
      await apiFetch(`/api/courses/${id}/modules`, { method: 'POST', body: JSON.stringify(modForm) });
      setNotice('Draft module created (NOT visible to trainees until explicitly published).');
      setNewModModal(false);
      setModForm({ title: '', description: '', objectives: '' });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Module creation failed.');
    }
  };

  const publishModule = async (moduleId: string) => {
    try {
      await apiFetch(`/api/courses/modules/${moduleId}/publish`, { method: 'POST' });
      setNotice('Module explicitly published and now visible to enrolled trainees.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish failed.');
    }
  };

  const reorderModule = async (idx: number, dir: -1 | 1) => {
    if (!id || !data) return;
    const mods = [...((data.modules as Array<Record<string, unknown>>) || [])];
    const target = idx + dir;
    if (target < 0 || target >= mods.length) return;
    [mods[idx], mods[target]] = [mods[target], mods[idx]];
    await apiFetch(`/api/courses/${id}/modules/reorder`, {
      method: 'POST',
      body: JSON.stringify({ orderedModuleIds: mods.map((m) => String(m.id)) }),
    });
    load();
  };

  const submitAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addItemModal) return;
    try {
      if (addItemModal.kind === 'VIDEO') {
        await apiFetch(`/api/courses/modules/${addItemModal.moduleId}/videos`, {
          method: 'POST',
          body: JSON.stringify({ title: addItemForm.title, description: addItemForm.description, url: addItemForm.url }),
        });
      } else {
        await apiFetch(`/api/courses/modules/${addItemModal.moduleId}/materials`, {
          method: 'POST',
          body: JSON.stringify({ title: addItemForm.title, description: addItemForm.description, contentText: addItemForm.contentText }),
        });
      }
      setNotice('Content added to module.');
      setAddItemModal(null);
      setAddItemForm({ title: '', description: '', url: 'https://', contentText: '' });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add item.');
    }
  };

  const submitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !propModal) return;
    try {
      await apiFetch('/api/courses/proposals', {
        method: 'POST',
        body: JSON.stringify({
          courseId: id,
          moduleId: propModal.moduleId,
          contentType: propModal.contentType,
          contentId: propModal.contentId,
          action: propModal.action,
          proposed: propModal.action === 'REMOVE' ? {} : { title: propTitle },
          reason: propReason,
        }),
      });
      setNotice('Proposal submitted to Course Creator. Existing published content remains active pending review.');
      setPropModal(null);
      setPropReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Proposal failed.');
    }
  };

  const saveModMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModMeta) return;
    try {
      await apiFetch(`/api/courses/modules/${String(editModMeta.id)}/meta`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editModMeta.title,
          description: editModMeta.description,
          objectives: editModMeta.objectives,
        }),
      });
      setNotice('Module metadata updated.');
      setEditModMeta(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update blocked.');
    }
  };

  const saveDeadline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deadlineModal) return;
    try {
      await apiFetch(`/api/courses/assessments/${deadlineModal.type}/${deadlineModal.id}/deadline`, {
        method: 'PATCH',
        body: JSON.stringify({ deadlineEnabled: deadlineModal.enabled, deadlineAt: deadlineModal.enabled && deadlineModal.at ? new Date(deadlineModal.at).toISOString() : null }),
      });
      setNotice('Assessment deadline updated and logged.');
      setDeadlineModal(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update deadline.');
    }
  };

  const postAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    await apiFetch(`/api/courses/${id}/announcements`, { method: 'POST', body: JSON.stringify(annForm) });
    setNotice(`Announcement posted (${annForm.visibility}).`);
    setAnnForm({ title: '', body: '', visibility: 'EVERYONE' });
    load();
  };

  const uploadExternalCert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !certTraineeId || !certFile) return;
    const fd = new FormData();
    fd.append('traineeId', certTraineeId);
    fd.append('file', certFile);
    try {
      await apiFetch(`/api/certificates/course/${id}/upload`, { method: 'POST', body: fd });
      setNotice('External certificate uploaded and assigned.');
      setCertTraineeId('');
      setCertFile(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Certificate upload failed.');
    }
  };

  if (error && !data) return <AlertMessage kind="error" message={error} />;
  if (!data) return <LoadingBlock />;

  const course = data.course as Record<string, unknown>;
  const modules = (data.modules as Array<Record<string, unknown>>) || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${String(course.code)}: ${String(course.title)}`}
        subtitle={isCreator ? 'Course Creator Governance View' : 'Course Mentor Teaching Studio'}
        action={
          !isCreator ? (
            <button onClick={() => setNewModModal(true)} className="inline-flex items-center gap-1.5 rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">
              <Plus className="h-3.5 w-3.5" /> Add Draft Module
            </button>
          ) : undefined
        }
      />
      {error && <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />}
      {notice && <AlertMessage kind="success" message={notice} onDismiss={() => setNotice('')} />}

      <div className="inline-flex flex-wrap gap-1 rounded-md border border-[#E3E0D8] bg-white p-1">
        {(
          isCreator
            ? [
                ['modules', 'Modules & Content'],
                ['live', 'Live Classes'],
                ['settings', 'Governance & Gate'],
                ['mentors', 'Assign Mentors'],
                ['performance', 'Performance'],
                ['certs', 'Certificates'],
                ['history', 'Version History'],
                ['comms', 'Announcements'],
              ]
            : [
                ['modules', 'Modules & Content'],
                ['live', 'Live Classes'],
                ['certs', 'Certificates'],
                ['history', 'Version History'],
                ['comms', 'Announcements'],
              ]
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k as typeof tab)}
            className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap ${tab === k ? 'bg-[#2F3E46] text-white' : 'text-[#6B7280]'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'modules' && (
        <div className="space-y-4">
          {modules.map((m, idx) => {
            const isPub = m.status === 'PUBLISHED';
            const videos = (m.videos as Array<Record<string, unknown>>) || [];
            const mats = (m.studyMaterials as Array<Record<string, unknown>>) || [];
            const tests = (m.tests as Array<Record<string, unknown>>) || [];
            return (
              <div key={String(m.id)} className="rounded-lg border border-[#E3E0D8] bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E3E0D8] pb-3">
                  <div>
                    <p className="font-mono-num text-xs text-[#6B7280]">
                      Order {Number(m.order_index)} · Status: <strong className={isPub ? 'text-[#52796F]' : 'text-[#D97706]'}>{String(m.status)}</strong>
                    </p>
                    <h3 className="mt-0.5 font-display text-lg font-semibold text-[#1F2937]">{String(m.title)}</h3>
                    <p className="mt-1 text-sm text-[#6B7280]">{String(m.description)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!isCreator && (
                      <>
                        <button onClick={() => reorderModule(idx, -1)} disabled={idx === 0} className="rounded border border-[#E3E0D8] p-1.5 disabled:opacity-40" aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
                        <button onClick={() => reorderModule(idx, 1)} disabled={idx === modules.length - 1} className="rounded border border-[#E3E0D8] p-1.5 disabled:opacity-40" aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
                        {!isPub && (
                          <button onClick={() => publishModule(String(m.id))} className="rounded-md bg-[#52796F] px-3 py-1.5 text-xs font-medium text-white">
                            Publish Module
                          </button>
                        )}
                      </>
                    )}
                    {(isCreator || !isPub) && (
                      <button
                        onClick={() => setEditModMeta({ id: m.id, title: m.title, description: m.description, objectives: m.objectives })}
                        className="rounded-md border border-[#E3E0D8] px-3 py-1.5 text-xs font-medium text-[#2F3E46]"
                      >
                        Edit Description
                      </button>
                    )}
                  </div>
                </div>

                {!isCreator && (
                  <div className="flex flex-wrap gap-2 text-xs">
                    <button onClick={() => setAddItemModal({ moduleId: String(m.id), kind: 'VIDEO' })} className="rounded border border-[#E3E0D8] px-2.5 py-1 hover:bg-[#F2F0EC]">+ Add Video</button>
                    <button onClick={() => setAddItemModal({ moduleId: String(m.id), kind: 'MATERIAL' })} className="rounded border border-[#E3E0D8] px-2.5 py-1 hover:bg-[#F2F0EC]">+ Add Study Material</button>
                  </div>
                )}

                <div className="space-y-2 text-xs">
                  {videos.map((v) => (
                    <div key={String(v.id)} className="flex flex-wrap items-center justify-between gap-2 rounded bg-[#F9F8F6] px-3 py-2">
                      <span>VIDEO · {String(v.title)} (v{Number(v.version)})</span>
                      {!isCreator && isPub && (
                        <div className="flex gap-2">
                          <button onClick={() => { setPropModal({ moduleId: String(m.id), contentType: 'VIDEO', contentId: String(v.id), title: String(v.title), action: 'EDIT' }); setPropTitle(String(v.title)); }} className="text-[#C05621] hover:underline">Propose Edit</button>
                          <button onClick={() => { setPropModal({ moduleId: String(m.id), contentType: 'VIDEO', contentId: String(v.id), title: String(v.title), action: 'REMOVE' }); }} className="text-[#DC2626] hover:underline">Propose Removal</button>
                        </div>
                      )}
                    </div>
                  ))}
                  {mats.map((sm) => (
                    <div key={String(sm.id)} className="flex flex-wrap items-center justify-between gap-2 rounded bg-[#F9F8F6] px-3 py-2">
                      <span>MATERIAL · {String(sm.title)} (v{Number(sm.version)})</span>
                      {!isCreator && isPub && (
                        <div className="flex gap-2">
                          <button onClick={() => { setPropModal({ moduleId: String(m.id), contentType: 'STUDY_MATERIAL', contentId: String(sm.id), title: String(sm.title), action: 'REPLACE' }); setPropTitle(String(sm.title)); }} className="text-[#C05621] hover:underline">Propose Replace</button>
                          <button onClick={() => { setPropModal({ moduleId: String(m.id), contentType: 'STUDY_MATERIAL', contentId: String(sm.id), title: String(sm.title), action: 'REMOVE' }); }} className="text-[#DC2626] hover:underline">Propose Removal</button>
                        </div>
                      )}
                    </div>
                  ))}
                  {tests.map((t) => (
                    <div key={String(t.id)} className="flex flex-wrap items-center justify-between gap-2 rounded bg-[#F9F8F6] px-3 py-2">
                      <span>TEST · {String(t.title)} (v{Number(t.current_version)}) · {t.deadline_enabled ? `Due ${formatDateTime(String(t.deadline_at))}` : 'No deadline'}</span>
                      {!isCreator && (
                        <button
                          onClick={() => setDeadlineModal({ type: 'TEST', id: String(t.id), title: String(t.title), enabled: Boolean(t.deadline_enabled), at: t.deadline_at ? String(t.deadline_at).slice(0, 16) : '' })}
                          className="text-[#2F3E46] font-medium hover:underline"
                        >
                          Change Deadline
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'settings' && isCreator && (
        <form onSubmit={saveSettings} className="max-w-2xl rounded-lg border border-[#E3E0D8] bg-white p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Gate Passing Criteria (%)</label>
              <input type="number" min={1} max={100} value={settingsForm.gatePassingPercent} onChange={(e) => setSettingsForm({ ...settingsForm, gatePassingPercent: Number(e.target.value) })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Certificate Mode</label>
              <select value={settingsForm.certificateMode} onChange={(e) => setSettingsForm({ ...settingsForm, certificateMode: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
                <option value="AUTO">AUTO (PDF + QR)</option>
                <option value="EXTERNAL_UPLOAD">EXTERNAL_UPLOAD</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Course Status</label>
              <select value={settingsForm.status} onChange={(e) => setSettingsForm({ ...settingsForm, status: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
                <option value="DRAFT">DRAFT</option>
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Course Description</label>
            <textarea rows={3} value={settingsForm.description} onChange={(e) => setSettingsForm({ ...settingsForm, description: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Course Learning Objectives</label>
            <textarea rows={2} value={settingsForm.objectives} onChange={(e) => setSettingsForm({ ...settingsForm, objectives: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          </div>
          <p className="text-xs text-[#6B7280]">Certificate mode changes apply only to future completions. Previously issued certificates are retained automatically.</p>
          <button type="submit" className="rounded-md bg-[#C05621] px-5 py-2 text-xs font-medium text-white">Save Governance Settings</button>
        </form>
      )}

      {tab === 'mentors' && isCreator && (
        <div className="rounded-lg border border-[#E3E0D8] bg-white divide-y divide-[#E3E0D8]">
          {availMentors.map((m) => (
            <div key={String(m.id)} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-medium text-[#1F2937]">{String(m.full_name)} <span className="text-xs text-[#6B7280]">({String(m.approval_status)})</span></p>
                <p className="text-xs text-[#6B7280]">{String(m.email)} · {String(m.designation || 'Mentor')}</p>
              </div>
              {Boolean(m.is_assigned) ? (
                <button onClick={() => removeMentor(String(m.id))} className="rounded-md border border-[#E3E0D8] px-3 py-1.5 text-xs text-[#DC2626]">Unassign</button>
              ) : (
                <button
                  disabled={m.approval_status !== 'APPROVED'}
                  onClick={() => assignMentor(String(m.id))}
                  className="rounded-md bg-[#2F3E46] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
                >
                  Assign Mentor
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'performance' && isCreator && perf && (
        <div className="space-y-6">
          <div className="rounded-lg border border-[#E3E0D8] bg-white overflow-x-auto">
            <h3 className="px-5 pt-4 pb-2 font-display text-sm font-semibold">Mentor Activity</h3>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E3E0D8] bg-[#F9F8F6] text-xs text-[#6B7280]">
                <tr><th className="px-4 py-2">Mentor</th><th className="px-4 py-2 text-right">Modules</th><th className="px-4 py-2 text-right">Proposals</th><th className="px-4 py-2 text-right">Deadlines</th><th className="px-4 py-2 text-right">Issue Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0D8] font-mono-num">
                {perf.mentors.map((m) => (
                  <tr key={String(m.id)}>
                    <td className="px-4 py-2.5 font-sans">{String(m.full_name)}</td>
                    <td className="px-4 py-2.5 text-right">{Number(m.modules_created)}</td>
                    <td className="px-4 py-2.5 text-right">{Number(m.proposals_submitted)}</td>
                    <td className="px-4 py-2.5 text-right">{Number(m.deadline_updates)}</td>
                    <td className="px-4 py-2.5 text-right">{Number(m.corrective_actions_taken)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rounded-lg border border-[#E3E0D8] bg-white overflow-x-auto">
            <h3 className="px-5 pt-4 pb-2 font-display text-sm font-semibold">Trainee Progress</h3>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E3E0D8] bg-[#F9F8F6] text-xs text-[#6B7280]">
                <tr><th className="px-4 py-2">Trainee</th><th className="px-4 py-2 text-right">Modules Completed</th><th className="px-4 py-2 text-right">Avg Test Score</th></tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0D8] font-mono-num">
                {perf.trainees.map((t) => (
                  <tr key={String(t.id)}>
                    <td className="px-4 py-2.5 font-sans">{String(t.full_name)}</td>
                    <td className="px-4 py-2.5 text-right">{Number(t.completed_modules)} / {Number(t.total_modules)}</td>
                    <td className="px-4 py-2.5 text-right">{t.avg_test_score != null ? `${Number(t.avg_test_score)}%` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'certs' && certData && (
        <div className="space-y-5">
          <form onSubmit={uploadExternalCert} className="rounded-lg border border-[#E3E0D8] bg-white p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold">Assign External Certificate (Faculty Upload)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs mb-1">Eligible Trainee</label>
                <select required value={certTraineeId} onChange={(e) => setCertTraineeId(e.target.value)} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-xs">
                  <option value="">Select completed trainee…</option>
                  {certData.eligibleTrainees.map((tr) => (
                    <option key={String(tr.id)} value={String(tr.id)}>{String(tr.full_name)} ({String(tr.email)})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs mb-1">Certificate PDF / Image</label>
                <input required type="file" onChange={(e) => setCertFile(e.target.files?.[0] || null)} className="text-xs w-full" />
              </div>
              <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white">
                <Upload className="h-3.5 w-3.5" /> Assign Certificate
              </button>
            </div>
          </form>

          <div className="rounded-lg border border-[#E3E0D8] bg-white divide-y divide-[#E3E0D8]">
            {certData.certificates.length === 0 ? (
              <p className="p-5 text-sm text-[#6B7280]">No certificates issued for this course yet.</p>
            ) : (
              certData.certificates.map((cert) => (
                <div key={String(cert.id)} className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-medium text-sm text-[#1F2937]">{String(cert.trainee_name)}</p>
                    <p className="font-mono-num text-[#6B7280]">{String(cert.certificate_hash)} · {String(cert.mode_issued)} · {String(cert.status)}</p>
                  </div>
                  <a href={`/api/certificates/${String(cert.id)}/download`} className="font-medium text-[#C05621] hover:underline">Download</a>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'history' && history && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-lg border border-[#E3E0D8] bg-white p-5">
            <h3 className="font-display text-sm font-semibold mb-3">Content Version History</h3>
            {history.contentHistory.length === 0 ? (
              <p className="text-xs text-[#6B7280]">No prior versions recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#E3E0D8] text-xs">
                {history.contentHistory.map((h) => (
                  <div key={String(h.id)} className="py-2.5">
                    <p className="font-medium">{String(h.content_type)} · v{Number(h.version)} archived by {String(h.changed_by_name)}</p>
                    <p className="font-mono-num text-[#6B7280]">{formatDateTime(String(h.changed_at))}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-lg border border-[#E3E0D8] bg-white p-5">
            <h3 className="font-display text-sm font-semibold mb-3">Removed Content History</h3>
            {history.removedContent.length === 0 ? (
              <p className="text-xs text-[#6B7280]">No removed items recorded.</p>
            ) : (
              <div className="divide-y divide-[#E3E0D8] text-xs">
                {history.removedContent.map((r) => (
                  <div key={String(r.id)} className="py-2.5">
                    <p className="font-medium">{String(r.content_type)}: {String(r.title)}</p>
                    <p className="text-[#6B7280]">Reason: {String(r.reason)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'live' && id && <CourseLiveClassesPanel courseId={id} />}

      {tab === 'comms' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={postAnnouncement} className="rounded-lg border border-[#E3E0D8] bg-white p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold">Post Course Announcement</h3>
            <input required placeholder="Announcement title" value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
            <textarea required rows={3} placeholder="Message…" value={annForm.body} onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
            <select value={annForm.visibility} onChange={(e) => setAnnForm({ ...annForm, visibility: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm">
              <option value="EVERYONE">Everyone (Trainees, Mentors, Creator)</option>
              <option value="MENTORS_ONLY">Mentors Only</option>
            </select>
            <button type="submit" className="rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">Post Announcement</button>
          </form>
          <div className="rounded-lg border border-[#E3E0D8] bg-white p-5 divide-y divide-[#E3E0D8]">
            {announcements.map((a) => (
              <div key={String(a.id)} className="py-3 text-xs">
                <p className="font-medium text-sm text-[#1F2937]">{String(a.title)}</p>
                <p className="text-[#6B7280]">{String(a.visibility)} · {String(a.author_name)}</p>
                <p className="mt-1 text-[#1F2937]">{String(a.body)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modals */}
      <Modal open={newModModal} onClose={() => setNewModModal(false)} title="Create Draft Module">
        <form onSubmit={createDraftModule} className="space-y-4">
          <input required placeholder="Module title" value={modForm.title} onChange={(e) => setModForm({ ...modForm, title: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          <textarea rows={3} placeholder="Description (optional)" value={modForm.description} onChange={(e) => setModForm({ ...modForm, description: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          <textarea required rows={2} placeholder="Learning objectives" value={modForm.objectives} onChange={(e) => setModForm({ ...modForm, objectives: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          <button type="submit" className="rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">Save as Draft</button>
        </form>
      </Modal>

      <Modal open={Boolean(editModMeta)} onClose={() => setEditModMeta(null)} title="Edit Module Description & Objectives">
        {editModMeta && (
          <form onSubmit={saveModMeta} className="space-y-3">
            <input required value={String(editModMeta.title)} onChange={(e) => setEditModMeta({ ...editModMeta, title: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
            <textarea rows={3} placeholder="Description (optional)" value={String(editModMeta.description)} onChange={(e) => setEditModMeta({ ...editModMeta, description: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
            <textarea required rows={2} value={String(editModMeta.objectives)} onChange={(e) => setEditModMeta({ ...editModMeta, objectives: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
            <button type="submit" className="rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white">Save Changes</button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(addItemModal)} onClose={() => setAddItemModal(null)} title={addItemModal?.kind === 'VIDEO' ? 'Add Video' : 'Add Study Material'}>
        <form onSubmit={submitAddItem} className="space-y-3">
          <input required placeholder="Title" value={addItemForm.title} onChange={(e) => setAddItemForm({ ...addItemForm, title: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          <input placeholder="Short description (optional)" value={addItemForm.description} onChange={(e) => setAddItemForm({ ...addItemForm, description: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          {addItemModal?.kind === 'VIDEO' ? (
            <input required type="url" placeholder="https://..." value={addItemForm.url} onChange={(e) => setAddItemForm({ ...addItemForm, url: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          ) : (
            <textarea required rows={5} placeholder="Study material notes…" value={addItemForm.contentText} onChange={(e) => setAddItemForm({ ...addItemForm, contentText: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          )}
          <button type="submit" className="rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white">Add Item</button>
        </form>
      </Modal>

      <Modal open={Boolean(propModal)} onClose={() => setPropModal(null)} title={`Submit ${propModal?.action} Proposal`}>
        <form onSubmit={submitProposal} className="space-y-3">
          <p className="text-xs text-[#6B7280]">Target: {propModal?.contentType} — {propModal?.title}. Current published content stays active until Creator approves.</p>
          {propModal?.action !== 'REMOVE' && (
            <input required placeholder="Proposed new title" value={propTitle} onChange={(e) => setPropTitle(e.target.value)} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          )}
          <textarea
            required={propModal?.action === 'REMOVE'}
            rows={3}
            placeholder={propModal?.action === 'REMOVE' ? 'Mandatory reason for removal…' : 'Reason / summary of change…'}
            value={propReason}
            onChange={(e) => setPropReason(e.target.value)}
            className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white">Submit Proposal to Creator</button>
        </form>
      </Modal>

      <Modal open={Boolean(deadlineModal)} onClose={() => setDeadlineModal(null)} title="Update Assessment Deadline">
        {deadlineModal && (
          <form onSubmit={saveDeadline} className="space-y-3">
            <p className="text-xs text-[#6B7280]">{deadlineModal.title} — applies to all unsubmitted trainees (including started attempts). Logged automatically.</p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={deadlineModal.enabled} onChange={(e) => setDeadlineModal({ ...deadlineModal, enabled: e.target.checked })} />
              Enforce deadline
            </label>
            {deadlineModal.enabled && (
              <input type="datetime-local" value={deadlineModal.at} onChange={(e) => setDeadlineModal({ ...deadlineModal, at: e.target.value })} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
            )}
            <button type="submit" className="rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-medium text-white">Save Deadline</button>
          </form>
        )}
      </Modal>
    </div>
  );
};

// Proposals Review Queue (Creator approves/rejects; Mentor tracks status)
export const ProposalsPage: React.FC = () => {
  const { user } = useAuth();
  const isCreator = user?.role === 'COURSE_CREATOR';
  const [proposals, setProposals] = useState<Array<Record<string, unknown>>>([]);
  const [rejectModal, setRejectModal] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    apiFetch<{ proposals: Array<Record<string, unknown>> }>('/api/courses/proposals/list')
      .then((d) => setProposals(d.proposals))
      .catch((e) => setError(e instanceof Error ? e.message : 'Unable to load proposals.'));
  };

  useEffect(() => {
    load();
  }, []);

  const review = async (id: string, decision: 'APPROVE' | 'REJECT', reason = '') => {
    setError('');
    try {
      await apiFetch(`/api/courses/proposals/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision, rejectionReason: reason }),
      });
      setNotice(`Proposal ${decision === 'APPROVE' ? 'approved and published' : 'rejected'}.`);
      setRejectModal(null);
      setRejectReason('');
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Review failed.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isCreator ? 'Content Modification Proposals' : 'My Submitted Proposals'}
        subtitle="A Mentor can never approve their own proposal. Rejected proposals remain unpublished."
      />
      {error && <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />}
      {notice && <AlertMessage kind="success" message={notice} onDismiss={() => setNotice('')} />}

      {proposals.length === 0 ? (
        <EmptyBlock title="No modification proposals" description="Proposals for edits, replacements, or removals of published content appear here." />
      ) : (
        <div className="space-y-4">
          {proposals.map((p) => (
            <div key={String(p.id)} className="rounded-lg border border-[#E3E0D8] bg-white p-6 space-y-2">
              <p className="font-mono-num text-xs text-[#6B7280]">
                {String(p.course_code)} · {String(p.action)} {String(p.content_type)} · Status: <strong className={p.status === 'APPROVED' ? 'text-[#52796F]' : p.status === 'REJECTED' ? 'text-[#DC2626]' : 'text-[#D97706]'}>{String(p.status)}</strong>
              </p>
              <p className="text-sm font-medium text-[#1F2937]">Submitted by {String(p.mentor_name)} · {formatDateTime(String(p.created_at))}</p>
              {Boolean(p.reason) && <p className="text-xs text-[#6B7280]">Reason: {String(p.reason)}</p>}
              {Boolean(p.rejection_reason) && <p className="text-xs text-[#DC2626]">Rejection Reason: {String(p.rejection_reason)}</p>}
              {isCreator && p.status === 'PENDING' && (
                <div className="flex gap-2 pt-3">
                  <button onClick={() => review(String(p.id), 'APPROVE')} className="rounded-md bg-[#52796F] px-4 py-1.5 text-xs font-medium text-white">Approve & Publish</button>
                  <button onClick={() => setRejectModal(String(p.id))} className="rounded-md border border-[#DC2626]/40 px-4 py-1.5 text-xs font-medium text-[#DC2626]">Reject</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(rejectModal)} onClose={() => setRejectModal(null)} title="Reject Proposal">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (rejectModal) review(rejectModal, 'REJECT', rejectReason);
          }}
          className="space-y-3"
        >
          <textarea required rows={3} placeholder="Explain why this proposal is rejected…" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm" />
          <button type="submit" className="rounded-md bg-[#DC2626] px-4 py-2 text-xs font-medium text-white">Confirm Rejection</button>
        </form>
      </Modal>
    </div>
  );
};
