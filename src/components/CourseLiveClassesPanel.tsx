import React, { useEffect, useState } from 'react';
import { Calendar, Clock, Edit3, ExternalLink, Plus, Video, XCircle } from 'lucide-react';
import { apiFetch, formatDateTime } from '../lib/api';
import { AlertMessage, EmptyBlock, Modal } from './SharedUI';

interface MeetingRecord {
  id: string;
  title: string;
  meeting_type: 'INDIVIDUAL' | 'GROUP' | 'DOUBT_SESSION';
  scheduled_at: string;
  duration_minutes: number;
  platform: string;
  status: 'SCHEDULED' | 'CANCELLED';
  link_url: string | null;
  notes: string;
  host_name: string;
  sessionState: 'LIVE_NOW' | 'UPCOMING' | 'PAST' | 'CANCELLED';
}

function toLocalDateTimeInput(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export const CourseLiveClassesPanel: React.FC<{ courseId: string }> = ({ courseId }) => {
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MeetingRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const defaultTime = () => toLocalDateTimeInput(new Date(Date.now() + 24 * 3600 * 1000).toISOString());

  const [form, setForm] = useState({
    title: '',
    meetingType: 'GROUP' as 'INDIVIDUAL' | 'GROUP' | 'DOUBT_SESSION',
    scheduledAt: defaultTime(),
    durationMinutes: 60,
    platform: 'Google Meet',
    linkUrl: '',
    notes: '',
    status: 'SCHEDULED' as 'SCHEDULED' | 'CANCELLED',
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ meetings: MeetingRecord[] }>(`/api/courses/${courseId}/meetings`);
      setMeetings(res.meetings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load live classes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      meetingType: 'GROUP',
      scheduledAt: defaultTime(),
      durationMinutes: 60,
      platform: 'Google Meet',
      linkUrl: '',
      notes: '',
      status: 'SCHEDULED',
    });
    setModalOpen(true);
  };

  const openEdit = (m: MeetingRecord) => {
    setEditing(m);
    setForm({
      title: m.title,
      meetingType: m.meeting_type,
      scheduledAt: toLocalDateTimeInput(m.scheduled_at),
      durationMinutes: m.duration_minutes || 60,
      platform: m.platform || 'Google Meet',
      linkUrl: m.link_url || '',
      notes: m.notes || '',
      status: m.status || 'SCHEDULED',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        meetingType: form.meetingType,
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        durationMinutes: Number(form.durationMinutes),
        platform: form.platform.trim(),
        linkUrl: form.linkUrl.trim(),
        notes: form.notes.trim(),
        ...(editing ? { status: form.status } : {}),
      };
      if (editing) {
        await apiFetch(`/api/courses/${courseId}/meetings/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setNotice('Live class updated and enrolled trainees notified.');
      } else {
        await apiFetch(`/api/courses/${courseId}/meetings`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setNotice('Live class scheduled and enrolled trainees notified.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save live class.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (m: MeetingRecord) => {
    setError('');
    try {
      await apiFetch(`/api/courses/${courseId}/meetings/${m.id}`, {
        method: 'DELETE',
      });
      setNotice(`Live class "${m.title}" cancelled.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel live class.');
    }
  };

  const upcoming = meetings.filter((m) => m.sessionState === 'LIVE_NOW' || m.sessionState === 'UPCOMING');
  const past = meetings.filter((m) => m.sessionState === 'PAST' || m.sessionState === 'CANCELLED');

  const renderCard = (m: MeetingRecord) => (
    <div key={m.id} className="rounded-lg border border-[#E3E0D8] bg-white p-4 space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#52796F]">
              {m.meeting_type.replace('_', ' ')} · {m.platform}
            </span>
            <span
              className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                m.sessionState === 'LIVE_NOW'
                  ? 'bg-[#FEF2F2] text-[#C05621] border-[#FDBA74]'
                  : m.sessionState === 'CANCELLED'
                    ? 'bg-[#FEF2F2] text-[#DC2626] border-[#FCA5A5]'
                    : m.sessionState === 'PAST'
                      ? 'bg-[#F3F4F6] text-[#6B7280] border-[#E5E7EB]'
                      : 'bg-[#E9F0EE] text-[#2F3E46] border-[#CBD5D0]'
              }`}
            >
              {m.sessionState === 'LIVE_NOW'
                ? 'Live Now'
                : m.sessionState === 'CANCELLED'
                  ? 'Cancelled'
                  : m.sessionState === 'PAST'
                    ? 'Completed'
                    : 'Upcoming'}
            </span>
          </div>
          <h4 className="mt-1 font-display text-sm font-semibold text-[#1F2937]">{m.title}</h4>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => openEdit(m)}
            className="inline-flex items-center gap-1 rounded border border-[#E3E0D8] bg-white px-2.5 py-1 text-xs font-medium text-[#2F3E46] hover:bg-[#F2F0EC]"
          >
            <Edit3 className="h-3 w-3" /> Edit
          </button>
          {m.status !== 'CANCELLED' && m.sessionState !== 'PAST' && (
            <button
              type="button"
              onClick={() => void handleCancel(m)}
              className="inline-flex items-center gap-1 rounded border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-1 text-xs font-medium text-[#DC2626] hover:bg-[#FEE2E2]"
            >
              <XCircle className="h-3 w-3" /> Cancel
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B7280]">
        <span className="inline-flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5 text-[#52796F]" />
          <span className="font-mono-num">{formatDateTime(m.scheduled_at)}</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5 text-[#52796F]" />
          <span className="font-mono-num">{m.duration_minutes} min</span>
        </span>
        <span>Host: {m.host_name}</span>
      </div>

      {m.notes && <p className="text-xs text-[#4B5563] bg-[#F9F8F6] rounded px-3 py-2 border border-[#E3E0D8]">{m.notes}</p>}

      {m.link_url && (
        <a
          href={m.link_url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C05621] hover:underline"
        >
          <Video className="h-3.5 w-3.5" />
          Open Meeting Link
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E3E0D8] bg-white p-5">
        <div>
          <h3 className="font-display text-base font-semibold text-[#2F3E46]">Live Classes & Doubt Sessions</h3>
          <p className="text-xs text-[#6B7280]">
            Schedule live sessions with real external meeting links (Google Meet, Zoom, Microsoft Teams, or Jitsi Meet). Enrolled trainees are notified automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#C05621] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9C4217]"
        >
          <Plus className="h-3.5 w-3.5" />
          Schedule Live Class
        </button>
      </div>

      {error && <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />}
      {notice && <AlertMessage kind="success" message={notice} onDismiss={() => setNotice('')} />}

      {loading ? (
        <p className="text-sm text-[#6B7280]">Loading live classes…</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#2F3E46]">
              Live Now & Upcoming ({upcoming.length})
            </h4>
            {upcoming.length === 0 ? (
              <EmptyBlock
                title="No upcoming sessions"
                description="Schedule a live class or doubt-clearing session so enrolled trainees can join directly."
              />
            ) : (
              <div className="space-y-3">{upcoming.map(renderCard)}</div>
            )}
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Past & Cancelled ({past.length})
            </h4>
            {past.length === 0 ? (
              <EmptyBlock
                title="No past sessions yet"
                description="Completed and cancelled classes will appear here."
              />
            ) : (
              <div className="space-y-3">{past.map(renderCard)}</div>
            )}
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Live Class' : 'Schedule Live Class'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#1F2937] mb-1">Class Title *</label>
            <input
              required
              minLength={3}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Week 3 Live Q&A: Synoptic Chart Analysis"
              className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm focus:border-[#2F3E46] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1F2937] mb-1">Session Type</label>
              <select
                value={form.meetingType}
                onChange={(e) => setForm({ ...form, meetingType: e.target.value as typeof form.meetingType })}
                className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm"
              >
                <option value="GROUP">Group Live Class</option>
                <option value="DOUBT_SESSION">Doubt-Clearing Session</option>
                <option value="INDIVIDUAL">Individual Mentoring</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F2937] mb-1">Platform *</label>
              <select
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value })}
                className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm"
              >
                <option value="Google Meet">Google Meet</option>
                <option value="Zoom">Zoom</option>
                <option value="Microsoft Teams">Microsoft Teams</option>
                <option value="Jitsi Meet">Jitsi Meet</option>
                <option value="Other">Other HTTPS Platform</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1F2937] mb-1">Date & Start Time *</label>
              <input
                type="datetime-local"
                required
                value={form.scheduledAt}
                onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F2937] mb-1">Duration (minutes) *</label>
              <input
                type="number"
                required
                min={15}
                max={480}
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm font-mono-num"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1F2937] mb-1">Meeting Link URL (HTTPS) *</label>
            <input
              type="url"
              required
              value={form.linkUrl}
              onChange={(e) => setForm({ ...form, linkUrl: e.target.value })}
              placeholder="https://meet.google.com/..."
              className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm"
            />
          </div>

          {editing && (
            <div>
              <label className="block text-xs font-medium text-[#1F2937] mb-1">Session Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as 'SCHEDULED' | 'CANCELLED' })}
                className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm"
              >
                <option value="SCHEDULED">Scheduled</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#1F2937] mb-1">Instructions / Notes (optional)</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Pre-reading topics, materials to keep handy, or joining notes…"
              className="w-full rounded-md border border-[#E3E0D8] px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-[#E3E0D8] bg-white px-4 py-2 text-xs font-medium text-[#2F3E46]"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#C05621] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9C4217] disabled:opacity-60"
            >
              {submitting ? 'Saving…' : editing ? 'Save Changes' : 'Schedule Class'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
