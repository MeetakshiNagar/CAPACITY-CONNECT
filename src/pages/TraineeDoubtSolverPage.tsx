import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, MessageSquareText, Send, Sparkles, Lock, RotateCcw } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AlertMessage, EmptyBlock, LoadingBlock, PageHeader } from '../components/SharedUI';

interface EnrolledCourse {
  id: string;
  code: string;
  title: string;
  category: string;
  status: string;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  sources?: Array<{ title: string; sourceType: string }>;
  matched?: boolean;
}

const DEFAULT_SUGGESTIONS: Record<string, string[]> = {
  'IMD-101': [
    'What is geostrophic wind balance?',
    'Define an isobar on a synoptic chart.',
    'How do I complete a module gate test?',
  ],
  'IMD-204': [
    'What is the difference between visible and infrared satellite imagery?',
    'How do water vapour channels detect upper-level troughs?',
    'What is convective cloud top brightness temperature?',
  ],
  'IMD-302': [
    'What does dBZ measure on Doppler radar?',
    'Explain radial velocity aliasing.',
    'How are hook echoes interpreted in nowcasting?',
  ],
  'IMD-401': [
    'What are kharif crop-weather advisory stages?',
    'How does soil moisture balance guide irrigation?',
  ],
};

function getSuggestionsForCourse(course: EnrolledCourse | null): string[] {
  if (!course) return [];
  return (
    DEFAULT_SUGGESTIONS[course.code] || [
      `Summarize key topics in ${course.code}.`,
      'What are the learning objectives of this course?',
      'Which notes or glossary terms should I review first?',
    ]
  );
}

/**
 * Dedicated Trainee-only AI Doubt Solver workspace.
 * - Uses local deterministic TF-IDF / keyword retrieval on the backend (NO external AI APIs).
 * - Ephemeral per-course conversations: never saved to DB, never exposed to Trainers or Admin.
 */
export const TraineeDoubtSolverPage: React.FC = () => {
  const [courses, setCourses] = useState<EnrolledCourse[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [historyByCourse, setHistoryByCourse] = useState<Record<string, ChatMessage[]>>({});

  useEffect(() => {
    setLoading(true);
    apiFetch<{ courses: EnrolledCourse[] }>('/api/courses/enrolled')
      .then((d) => {
        setCourses(d.courses);
        if (d.courses.length > 0) {
          setSelectedId(d.courses[0].id);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load enrolled courses.'))
      .finally(() => setLoading(false));
  }, []);

  const activeCourse = courses.find((c) => c.id === selectedId) || null;
  const messages = activeCourse ? historyByCourse[activeCourse.id] || [] : [];
  const suggestions = getSuggestionsForCourse(activeCourse);

  const askQuestion = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || !activeCourse || busy) return;
    const courseId = activeCourse.id;

    setHistoryByCourse((prev) => ({
      ...prev,
      [courseId]: [...(prev[courseId] || []), { role: 'user', text: trimmed }],
    }));
    setQuery('');
    setBusy(true);
    try {
      const data = await apiFetch<{
        answer: string;
        matched?: boolean;
        sources: Array<{ title: string; sourceType: string }>;
      }>(`/api/courses/${courseId}/chatbot`, {
        method: 'POST',
        body: JSON.stringify({ query: trimmed }),
      });
      setHistoryByCourse((prev) => ({
        ...prev,
        [courseId]: [
          ...(prev[courseId] || []),
          { role: 'assistant', text: data.answer, sources: data.sources, matched: data.matched },
        ],
      }));
    } catch (err) {
      setHistoryByCourse((prev) => ({
        ...prev,
        [courseId]: [
          ...(prev[courseId] || []),
          {
            role: 'assistant',
            text: err instanceof Error ? err.message : 'Unable to retrieve course material right now.',
            matched: false,
          },
        ],
      }));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void askQuestion(query);
  };

  const clearCurrentChat = () => {
    if (!activeCourse) return;
    setHistoryByCourse((prev) => {
      const copy = { ...prev };
      delete copy[activeCourse.id];
      return copy;
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Doubt Solver"
        subtitle="Ask course-specific questions grounded in your enrolled course modules, notes, FAQs, and glossary entries."
        action={
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E3E0D8] bg-white px-3 py-1.5 text-xs font-medium text-[#52796F]">
            <Lock className="h-3.5 w-3.5" />
            Private · Ephemeral · Trainee Only
          </span>
        }
      />

      {error && <AlertMessage kind="error" message={error} onDismiss={() => setError('')} />}

      {loading ? (
        <LoadingBlock label="Loading your enrolled courses…" />
      ) : courses.length === 0 ? (
        <EmptyBlock
          title="Enroll in a course to use AI Doubt Solver"
          description="The doubt solver searches strictly within courses you are enrolled in. Browse Available Courses to get started."
          action={
            <Link
              to="/trainee/catalogue"
              className="inline-flex rounded-md bg-[#C05621] px-4 py-2 text-xs font-medium text-white hover:bg-[#9C4217]"
            >
              Browse Available Courses
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Course Context Selector */}
          <aside className="lg:col-span-4 space-y-3">
            <div className="rounded-lg border border-[#E3E0D8] bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] mb-3">
                Select Course Context
              </p>
              <div className="space-y-2">
                {courses.map((c) => {
                  const active = c.id === activeCourse?.id;
                  const count = (historyByCourse[c.id] || []).length;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className={`w-full rounded-md border p-3 text-left transition-colors ${
                        active
                          ? 'border-[#2F3E46] bg-[#2F3E46] text-white'
                          : 'border-[#E3E0D8] bg-white text-[#1F2937] hover:bg-[#F9F8F6]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-mono-num text-[11px] font-semibold ${active ? 'text-[#E9A682]' : 'text-[#52796F]'}`}>
                          {c.code}
                        </span>
                        {count > 0 && (
                          <span className={`font-mono-num text-[10px] ${active ? 'text-white/80' : 'text-[#6B7280]'}`}>
                            {Math.ceil(count / 2)} Q
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-medium leading-snug">{c.title}</p>
                      <p className={`mt-0.5 text-[11px] ${active ? 'text-white/75' : 'text-[#6B7280]'}`}>
                        {c.category}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg border border-[#E3E0D8] bg-white p-4 text-xs text-[#6B7280] space-y-2">
              <p className="font-semibold text-[#2F3E46]">How answers are generated</p>
              <p className="leading-relaxed">
                Uses local keyword & TF-IDF retrieval strictly over the selected course’s published modules, study materials, FAQs, and glossary entries.
              </p>
              <p className="leading-relaxed">
                Conversations remain completely private in your browser session and are never stored or visible to Trainers or Administrators.
              </p>
            </div>
          </aside>

          {/* Main Conversation Panel */}
          <section className="lg:col-span-8 rounded-lg border border-[#E3E0D8] bg-white flex flex-col min-h-[540px] max-h-[72vh]">
            {activeCourse && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3E0D8] bg-[#F9F8F6] px-5 py-3.5 rounded-t-lg">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-xs font-semibold text-[#C05621]">
                        {activeCourse.code}
                      </span>
                      <span className="text-xs text-[#6B7280]">· Active Course Context</span>
                    </div>
                    <h2 className="truncate font-display text-base font-semibold text-[#2F3E46]">
                      {activeCourse.title}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      to={`/trainee/course/${activeCourse.id}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#E3E0D8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#2F3E46] hover:bg-[#F2F0EC]"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Open Course
                    </Link>
                    {messages.length > 0 && (
                      <button
                        type="button"
                        onClick={clearCurrentChat}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E3E0D8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#6B7280] hover:text-[#2F3E46]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4 space-y-5">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E9F0EE] text-[#52796F]">
                        <MessageSquareText className="h-6 w-6" />
                      </div>
                      <div className="max-w-md">
                        <h3 className="font-display text-base font-semibold text-[#2F3E46]">
                          Ask a doubt from {activeCourse.code}
                        </h3>
                        <p className="mt-1 text-xs text-[#6B7280] leading-relaxed">
                          Get instant, grounded answers drawn directly from this course’s modules, notes, FAQs, and glossary. Pick a starter prompt or type your own question below.
                        </p>
                      </div>
                      <div className="flex flex-wrap justify-center gap-2 max-w-lg">
                        {suggestions.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => void askQuestion(s)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#E3E0D8] bg-[#F9F8F6] px-3 py-2 text-xs text-[#2F3E46] hover:border-[#52796F] hover:bg-[#E9F0EE]/50 transition-colors text-left"
                          >
                            <Sparkles className="h-3.5 w-3.5 text-[#C05621] shrink-0" />
                            <span>{s}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    messages.map((m, idx) => (
                      <div
                        key={idx}
                        className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                            m.role === 'user'
                              ? 'bg-[#C05621] text-white'
                              : 'border border-[#E3E0D8] bg-[#F9F8F6] text-[#1F2937]'
                          }`}
                        >
                          <p className="text-[13px]">{m.text}</p>
                          {m.sources && m.sources.length > 0 && (
                            <div className="mt-2.5 pt-2 border-t border-[#E3E0D8] text-[11px] text-[#52796F]">
                              <span className="font-semibold">Sources ({activeCourse.code}): </span>
                              {m.sources.map((s) => `${s.title} (${s.sourceType})`).join(' · ')}
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleSubmit} className="border-t border-[#E3E0D8] p-4 flex gap-2.5 bg-white rounded-b-lg">
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={`Ask a question about ${activeCourse.code}…`}
                    className="flex-1 rounded-md border border-[#E3E0D8] px-3.5 py-2 text-sm focus:border-[#2F3E46] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busy || !query.trim()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#2F3E46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F2937] disabled:opacity-50 transition-colors"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {busy ? 'Searching…' : 'Ask'}
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
