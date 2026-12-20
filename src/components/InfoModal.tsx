import React, { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { submitFeedbackToCloud } from '../services/firestoreStore';
import { useAuth } from '../contexts/AuthContext';

export const InfoModal: React.FC<{
  initialTab: 'about' | 'privacy' | 'terms' | 'contact';
  onClose: () => void;
}> = ({ initialTab, onClose }) => {
  const { user } = useAuth();
  const [tab, setTab] = useState<'about' | 'privacy' | 'terms' | 'contact'>(initialTab);
  const [category, setCategory] = useState<'general' | 'bug' | 'feature'>('general');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState('');

  const handleFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 5) {
      setStatus('Please enter at least 5 characters.');
      return;
    }
    setSending(true);
    setStatus('');
    try {
      if (user) {
        await submitFeedbackToCloud(category, message);
        setStatus('Thank you — your feedback was submitted securely.');
      } else {
        setStatus('Please sign in first to submit feedback to our database.');
      }
      if (user) setMessage('');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Unable to send feedback.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Application information"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] shadow-2xl max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap gap-1">
            {(
              [
                ['about', 'About'],
                ['privacy', 'Privacy Policy'],
                ['terms', 'Terms'],
                ['contact', 'Contact & Feedback'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  tab === key
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Close information dialog"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto text-sm text-slate-600 dark:text-slate-300 leading-relaxed space-y-4">
          {tab === 'about' && (
            <>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">About EssayCraft AI</h3>
              <p>
                EssayCraft AI is an academic intelligence platform designed to help students,
                teachers, researchers, and writers think clearly, structure arguments rigorously,
                verify factual claims responsibly, and improve their independent writing craft.
              </p>
              <p>
                Instead of producing opaque essays without context, every module explains its
                reasoning — exact word budgets, research limitations, verification evidence, and
                actionable revision notes.
              </p>
            </>
          )}

          {tab === 'privacy' && (
            <>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Privacy Policy</h3>
              <p>
                <strong>Data ownership:</strong> Your profile, outlines, documents, research
                reports, knowledge maps, and verification checks are isolated to your Firebase
                account using ownership-based security rules. Documents remain private unless you
                explicitly enable sharing.
              </p>
              <p>
                <strong>AI processing:</strong> Prompts sent to AI modules are processed via
                server-side Google Gemini API calls with stateless storage flags enabled where
                applicable. API keys are never exposed to the browser.
              </p>
              <p>
                <strong>Controls:</strong> You can export your personal workspace data as JSON or
                permanently delete your account at any time inside Settings.
              </p>
            </>
          )}

          {tab === 'terms' && (
            <>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Terms of Service</h3>
              <p>
                EssayCraft AI is an educational assistance tool. AI-generated feedback, outlines,
                and readability notes are informational estimates — not official academic grades,
                guaranteed plagiarism verdicts, or absolute factual guarantees.
              </p>
              <p>
                Always verify critical facts, quotes, and citations against primary sources and
                follow your institution’s academic integrity policies.
              </p>
            </>
          )}

          {tab === 'contact' && (
            <>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Contact &amp; Feedback</h3>
              <p>Share bug reports, feature requests, or suggestions directly with the platform team.</p>
              <form onSubmit={(e) => void handleFeedback(e)} className="space-y-4">
                <div>
                  <label htmlFor="fb-category" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Category
                  </label>
                  <select
                    id="fb-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as 'general' | 'bug' | 'feature')}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B14] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="general">General Feedback</option>
                    <option value="feature">Feature Suggestion</option>
                    <option value="bug">Bug Report</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="fb-message" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Message
                  </label>
                  <textarea
                    id="fb-message"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your idea or issue..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B14] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                {status && <p className="text-xs text-cyan-600 dark:text-cyan-400">{status}</p>}
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-60"
                >
                  {sending && <Loader2 className="w-4 h-4 animate-spin" />}
                  Submit Feedback
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
