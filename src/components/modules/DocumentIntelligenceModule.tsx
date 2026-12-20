import React, { useCallback, useEffect, useState } from 'react';
import { FileUp, Loader2, RefreshCw, Shield } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { analyzeDocument } from '../../services/aiClient';
import { MarkdownRenderer } from '../MarkdownRenderer';

type DocTask = 'summarize' | 'key_concepts' | 'outline' | 'study_notes' | 'arguments' | 'questions' | 'qa';

export const DocumentIntelligenceModule: React.FC = () => {
  const { language, pendingDocumentFile, setPendingDocumentFile, showToast } = useWorkspace();
  const [fileName, setFileName] = useState('');
  const [mimeType, setMimeType] = useState('');
  const [base64Data, setBase64Data] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [task, setTask] = useState<DocTask>('summarize');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [output, setOutput] = useState('');

  const loadFile = useCallback((file: File) => {
    if (file.size > 2.5 * 1024 * 1024) {
      setError('Maximum upload size for instant analysis is 2.5 MB.');
      return;
    }
    const docxMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const allowed = [
      'application/pdf',
      'text/plain',
      'text/markdown',
      'image/png',
      'image/jpeg',
      'image/webp',
      docxMime,
    ];
    const resolvedMime =
      file.type ||
      (file.name.toLowerCase().endsWith('.md')
        ? 'text/markdown'
        : file.name.toLowerCase().endsWith('.txt')
          ? 'text/plain'
          : file.name.toLowerCase().endsWith('.docx')
            ? docxMime
            : '');
    if (!allowed.includes(resolvedMime)) {
      setError('Supported formats: PDF, DOCX, TXT, Markdown (.md), PNG, JPEG, or WebP.');
      return;
    }
    setError('');
    setFileName(file.name);
    setMimeType(resolvedMime);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
      setBase64Data(base64);
      setPastedText('');
      showToast(`Loaded ${file.name}`);
    };
    reader.onerror = () => {
      setFileName('');
      setMimeType('');
      setBase64Data('');
      setError('Could not read the selected file. Please try uploading it again.');
    };
    reader.readAsDataURL(file);
  }, [showToast]);

  useEffect(() => {
    if (pendingDocumentFile) {
      const file = pendingDocumentFile;
      setPendingDocumentFile(null);
      loadFile(file);
    }
  }, [pendingDocumentFile, setPendingDocumentFile, loadFile]);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    loadFile(file);
  };

  const runAnalysis = async () => {
    if (!base64Data && pastedText.trim().length < 20) {
      setError('Upload a supported file or paste at least 20 characters of document text.');
      return;
    }
    if (task === 'qa' && question.trim().length < 3) {
      setError('Enter a question to ask about the document.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await analyzeDocument({
        fileName: fileName || 'Pasted Document',
        task,
        question: question.trim(),
        content: pastedText || undefined,
        base64Data: base64Data || undefined,
        mimeType: mimeType || undefined,
        language,
      });
      setOutput(res.result);
      showToast('Document analysis complete');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze document.');
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAnalysis();
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-8 py-6 sm:py-8 space-y-7">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
          Document Intelligence
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Upload PDF, DOCX, TXT, Markdown, or image notes (or paste text) to summarize, extract arguments, build study notes, or ask questions.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleAnalyze(e)}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-5 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-violet-500/50 bg-violet-500/5 px-4 py-3 text-sm font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-500/10 transition-colors">
            <FileUp className="w-4 h-4" />
            <span>{fileName ? `Replace: ${fileName}` : 'Upload PDF / DOCX / TXT / MD / Image'}</span>
            <input type="file" accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp" onChange={handleFile} className="hidden" />
          </label>
          {fileName && (
            <button
              type="button"
              onClick={() => { setFileName(''); setBase64Data(''); setMimeType(''); }}
              className="text-xs text-slate-500 hover:text-red-500"
            >
              Remove file
            </button>
          )}
        </div>

        <div>
          <label htmlFor="doc-paste" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Or paste document text directly
          </label>
          <textarea
            id="doc-paste"
            rows={5}
            value={pastedText}
            onChange={(e) => { setPastedText(e.target.value); if (e.target.value) { setBase64Data(''); setFileName(''); } }}
            placeholder="Paste notes, paper excerpts, or readings..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="doc-task" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Analysis Task
            </label>
            <select
              id="doc-task"
              value={task}
              onChange={(e) => setTask(e.target.value as DocTask)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="summarize">Summarize Document</option>
              <option value="key_concepts">Extract Key Concepts</option>
              <option value="outline">Generate Outline</option>
              <option value="study_notes">Create Study Notes</option>
              <option value="arguments">Identify Arguments &amp; Evidence</option>
              <option value="questions">Generate Revision Questions</option>
              <option value="qa">Ask a Specific Question</option>
            </select>
          </div>
          {task === 'qa' && (
            <div>
              <label htmlFor="doc-question" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Your Question
              </label>
              <input
                id="doc-question"
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="What methodology does the author use?"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
          )}
        </div>

        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            <span>{error}</span>
            {(base64Data || pastedText.trim().length >= 20) && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void runAnalysis()}
                className="inline-flex items-center gap-1 rounded border border-red-500/40 px-2.5 py-1 text-[11px] font-medium hover:bg-red-500/15 disabled:opacity-50"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Shield className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            Uploaded contents are isolated as untrusted data so embedded instructions cannot alter system behavior.
          </p>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{loading ? 'Analyzing...' : 'Analyze Document'}</span>
          </button>
        </div>
      </form>

      {output && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Analysis Result
          </h2>
          <MarkdownRenderer content={output} />
        </div>
      )}
    </div>
  );
};
