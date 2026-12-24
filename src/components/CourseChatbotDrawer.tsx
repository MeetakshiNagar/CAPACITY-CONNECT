import React, { useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  sources?: Array<{ title: string; sourceType: string }>;
}

/**
 * Course-specific floating chatbot drawer (Section 19).
 * - Strictly rendered ONLY for enrolled TRAINEES.
 * - Uses local deterministic TF-IDF retrieval on server (NO external AI APIs).
 * - Ephemeral conversation (cleared on refresh/close, never exposed to Trainers or Admin).
 */
export const CourseChatbotDrawer: React.FC<{ courseId: string; courseCode: string }> = ({
  courseId,
  courseCode,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: `Ask about ${courseCode} modules, notes, FAQs, or glossary terms. Responses use local keyword & TF-IDF retrieval only—conversations are ephemeral and private.`,
    },
  ]);

  const sendQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || busy) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setQuery('');
    setBusy(true);
    try {
      const data = await apiFetch<{
        answer: string;
        sources: Array<{ title: string; sourceType: string }>;
      }>(`/api/courses/${courseId}/chatbot`, {
        method: 'POST',
        body: JSON.stringify({ query: trimmed }),
      });
      setMessages((prev) => [...prev, { role: 'assistant', text: data.answer, sources: data.sources }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to retrieve course notes right now.',
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-md bg-[#2F3E46] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#243036] transition-colors"
        >
          <MessageSquare className="h-4 w-4" />
          Course Assistant
        </button>
      )}

      {open && (
        <div className="fixed bottom-5 right-5 z-40 w-[340px] sm:w-[390px] max-w-[calc(100vw-2rem)] rounded-lg border border-[#E3E0D8] bg-white flex flex-col max-h-[70vh]">
          <div className="flex items-center justify-between border-b border-[#E3E0D8] bg-[#2F3E46] px-4 py-3 text-white rounded-t-lg">
            <div>
              <p className="font-display text-sm font-semibold">{courseCode} Learning Assistant</p>
              <p className="text-[11px] text-white/75">Local retrieval · Ephemeral · Private</p>
            </div>
            <button onClick={() => setOpen(false)} className="text-white/80 hover:text-white" aria-label="Close assistant">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-md px-3 py-2.5 leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'ml-8 bg-[#C05621] text-white'
                    : 'mr-4 border border-[#E3E0D8] bg-[#F9F8F6] text-[#1F2937]'
                }`}
              >
                <p className="text-xs">{m.text}</p>
                {m.sources && m.sources.length > 0 && (
                  <p className="mt-2 pt-1.5 border-t border-[#E3E0D8] text-[11px] text-[#6B7280]">
                    Sources: {m.sources.map((s) => `${s.title} (${s.sourceType})`).join(' · ')}
                  </p>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={sendQuery} className="border-t border-[#E3E0D8] p-3 flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. What is an isobar?"
              className="flex-1 rounded-md border border-[#E3E0D8] px-3 py-1.5 text-xs focus:border-[#2F3E46] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center rounded-md bg-[#2F3E46] px-3 py-1.5 text-white hover:bg-[#243036] disabled:opacity-60"
              aria-label="Send question"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
