import React, { useState } from 'react';
import { GraduationCap, Loader2, RefreshCw } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { askProfessor } from '../../services/aiClient';
import { ACADEMIC_LEVELS, type AcademicLevel, type ProfessorResult } from '../../types/essaycraft';

export const AIProfessorModule: React.FC = () => {
  const { language, showToast } = useWorkspace();
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState<AcademicLevel>('Undergraduate');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ProfessorResult | null>(null);
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  const [revealedAnswers, setRevealedAnswers] = useState<Record<number, boolean>>({});
  const [quizChoices, setQuizChoices] = useState<Record<number, number>>({});

  const runLesson = async () => {
    if (topic.trim().length < 2) {
      setError('Enter a concept or subject to study.');
      return;
    }
    setError('');
    setLoading(true);
    setFlipped({});
    setRevealedAnswers({});
    setQuizChoices({});
    try {
      const data = await askProfessor({ topic: topic.trim(), level, language });
      setResult(data);
      showToast('Lesson, flashcards, and quiz ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate lesson.');
    } finally {
      setLoading(false);
    }
  };

  const handleLearn = async (e: React.FormEvent) => {
    e.preventDefault();
    await runLesson();
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-8 py-6 sm:py-8 space-y-7">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
          AI Professor
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Master concepts independently with step-by-step explanations, examples, flashcards, practice prompts, and self-checks in {language}.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleLearn(e)}
        className="flex flex-col sm:flex-row gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-4"
      >
        <input
          type="text"
          aria-label="Concept to learn"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="e.g., Keynesian Multiplier or Foucauldian Discourse Analysis"
          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3.5 py-2 text-sm text-slate-900 dark:text-white"
        />
        <select
          aria-label="Academic level"
          value={level}
          onChange={(e) => setLevel(e.target.value as AcademicLevel)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm text-slate-900 dark:text-white"
        >
          {ACADEMIC_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-5 py-2 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-60 whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GraduationCap className="w-4 h-4" />}
          <span>{loading ? 'Preparing...' : 'Teach Me'}</span>
        </button>
      </form>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
          <span>{error}</span>
          {topic.trim().length >= 2 && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void runLesson()}
              className="inline-flex items-center gap-1 rounded border border-red-500/40 px-2.5 py-1 text-[11px] font-medium hover:bg-red-500/15 disabled:opacity-50"
            >
              <RefreshCw className="w-3 h-3" />
              Retry
            </button>
          )}
        </div>
      )}

      {result ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">{result.topic}</h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{result.explanation}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Step-by-Step Breakdown</h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                  {result.stepByStep.map((s, i) => <li key={i}>{s}</li>)}
                </ol>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Simple Examples</h3>
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                  {result.simpleExamples.map((ex, i) => <li key={i}>{ex}</li>)}
                </ul>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Revision Notes</h3>
              <ul className="list-disc pl-5 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                {result.revisionNotes.map((n, i) => <li key={i}>{n}</li>)}
              </ul>
            </div>
          </div>

          {/* Flashcards */}
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-3">Flashcards (click to flip)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {result.flashcards.map((card, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setFlipped((prev) => ({ ...prev, [i]: !prev[i] }))}
                  className="min-h-[120px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 text-left hover:border-violet-500/40 transition-colors"
                >
                  <p className="text-[11px] font-medium text-cyan-600 dark:text-cyan-400 mb-1.5">
                    {flipped[i] ? 'Answer' : `Card ${i + 1} · Question`}
                  </p>
                  <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                    {flipped[i] ? card.back : card.front}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Practice Questions */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Practice Questions</h3>
            {result.practiceQuestions.map((pq, i) => (
              <div key={i} className="pb-4 border-b last:border-b-0 border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-sm font-medium text-slate-900 dark:text-white">{i + 1}. {pq.question}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Hint: {pq.hint}</p>
                <button
                  type="button"
                  onClick={() => setRevealedAnswers((prev) => ({ ...prev, [i]: !prev[i] }))}
                  className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline"
                >
                  {revealedAnswers[i] ? 'Hide model answer' : 'Reveal model answer'}
                </button>
                {revealedAnswers[i] && (
                  <p className="text-sm text-slate-600 dark:text-slate-300 pt-1">{pq.answer}</p>
                )}
              </div>
            ))}
          </div>

          {/* Self-Assessment Quiz */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6 space-y-5">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Self-Assessment Quiz</h3>
            {result.quiz.map((q, qi) => {
              const picked = quizChoices[qi];
              const answered = picked !== undefined;
              return (
                <div key={qi} className="space-y-2.5">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{qi + 1}. {q.question}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oi) => {
                      const isCorrect = oi === q.correctIndex;
                      const isPicked = picked === oi;
                      let cls = 'border-slate-200 dark:border-slate-700 hover:border-violet-500/40';
                      if (answered && isCorrect) cls = 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
                      else if (answered && isPicked && !isCorrect) cls = 'border-red-500 bg-red-500/10 text-red-700 dark:text-red-300';
                      return (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => setQuizChoices((prev) => ({ ...prev, [qi]: oi }))}
                          className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {answered && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {picked === q.correctIndex ? 'Correct — ' : 'Review — '}
                      {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 py-14 text-center">
          <GraduationCap className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Ask AI Professor to break down any academic concept with study aids and quizzes.
          </p>
        </div>
      )}
    </div>
  );
};
