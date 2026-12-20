import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  FileText,
  GitBranch,
  Globe,
  Laptop,
  Lock,
  Monitor,
  Scale,
  Search,
  ShieldCheck,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { EssayCraftLogo, IntelligenceOrb } from './BrandVisuals';
import { PWAInstallButton } from './PWAInstallButton';
import { allocateWordCounts } from '../utils/wordAllocation';
import { ESSAY_TYPES, type EssayType } from '../types/essaycraft';

interface LandingPageProps {
  onGetStarted: () => void;
  onSignIn: () => void;
  onOpenInfo: (tab: 'about' | 'privacy' | 'terms' | 'contact') => void;
}

const FEATURES = [
  {
    icon: FileText,
    title: 'Exact-Word Outline Studio',
    description:
      'Enter any topic and custom word limit. Section allocations across introduction, body arguments, counterargument, and conclusion sum strictly to your target.',
  },
  {
    icon: Search,
    title: 'Source-Grounded Research',
    description:
      'Investigate complex questions with live search grounding, clickable source links, comparative synthesis, and explicit notes on limitations and uncertainty.',
  },
  {
    icon: ShieldCheck,
    title: 'Truth Engine Verification',
    description:
      'Extract factual claims from drafts and evaluate them against retrieved evidence without invented citations, fake DOIs, or fabricated confidence scores.',
  },
  {
    icon: GitBranch,
    title: 'Interactive Knowledge Canvas',
    description:
      'Visualize arguments, evidence, questions, and counterpoints as draggable, zoomable concept graphs and convert them directly into structured outlines.',
  },
  {
    icon: BookOpen,
    title: 'Writing Studio & Analytics',
    description:
      'Draft in a rich-text workspace with section targets, autosave, version history, focus mode, and educational feedback designed to build independent mastery.',
  },
  {
    icon: Globe,
    title: 'Multilingual & Voice Ready',
    description:
      'Work in English, Kannada, Hindi, Telugu, Tamil, Malayalam, Marathi, Bengali, and global languages with browser speech-to-text and read-aloud controls.',
  },
];

const FAQS = [
  {
    q: 'How does EssayCraft AI ensure outline word counts add up exactly?',
    a: 'Every generated outline passes through a deterministic largest-remainder allocator after AI structuring. Section budgets are rebalanced mathematically so their sum matches your requested word limit down to the single word.',
  },
  {
    q: 'Does EssayCraft AI invent academic citations or verification scores?',
    a: 'No. Source links in Deep Research and Truth Engine come strictly from live search grounding annotations returned by the backend. When search evidence is unavailable or inconclusive, claims are clearly marked as not independently checked or insufficient evidence.',
  },
  {
    q: 'How are my account and private documents protected?',
    a: 'Credentials are handled by Firebase Authentication (never stored as plaintext passwords). Firestore documents are isolated per user via ownership-based security rules, and Gemini API requests run strictly on the server.',
  },
  {
    q: 'Can I install EssayCraft AI on my phone, tablet, or desktop?',
    a: 'Yes. EssayCraft AI is built as a responsive Progressive Web App with offline access to locally cached documents and install support across Chromium desktop/Android browsers plus guided Add to Home Screen instructions on iOS Safari.',
  },
  {
    q: 'Does it replace the student’s own thinking and writing?',
    a: 'No. Every outline explains why each section matters and how to develop it independently, and Writing Analytics explains every suggestion rather than silently overwriting your draft.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onGetStarted,
  onSignIn,
  onOpenInfo,
}) => {
  const [demoWords, setDemoWords] = useState(1200);
  const [demoType, setDemoType] = useState<EssayType>('Argumentative');
  const [demoBodies, setDemoBodies] = useState(3);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const demoAllocation = useMemo(() => {
    const counts = allocateWordCounts(demoWords, demoBodies, demoType);
    const hasCounter =
      demoType === 'Argumentative' || demoType === 'Persuasive' || demoType === 'Research-based';
    const labels = [
      'Introduction & Thesis',
      ...Array.from({ length: demoBodies }, (_, i) => `Body Argument ${i + 1}`),
      ...(hasCounter ? ['Counterargument & Rebuttal'] : []),
      'Conclusion & Takeaway',
    ];
    return labels.map((label, idx) => ({
      label,
      words: counts[idx] || 0,
      pct: Math.round(((counts[idx] || 0) / demoWords) * 100),
    }));
  }, [demoWords, demoBodies, demoType]);

  const demoSum = demoAllocation.reduce((acc, s) => acc + s.words, 0);

  return (
    <div className="min-h-screen bg-[#080B14] text-[#F8FAFC] overflow-x-hidden">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#080B14]/80 backdrop-blur-xl pt-safe">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-5 sm:px-8 h-16">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <EssayCraftLogo size={26} />
            <span className="font-display">EssayCraft AI</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
          >
            <a href="#preview" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Preview
            </a>
            <a href="#features" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#faq" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onGetStarted}
              className="rounded-lg bg-violet-600 px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="relative isolate overflow-hidden">
        <img
          src="/src/assets/images/essaycraft_hero_backdrop_1797769999050.jpg"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#080B14]/70 via-[#080B14]/78 to-[#080B14]"
        />
        <div
          aria-hidden="true"
          className="absolute -top-32 left-1/2 h-[520px] w-[860px] -translate-x-1/2 rounded-full blur-3xl aurora-drift pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse, rgba(139,92,246,0.22), rgba(34,211,238,0.12) 45%, transparent 72%)',
          }}
        />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 py-16 sm:py-24 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="lg:col-span-7"
            >
              <p className="text-xs sm:text-sm font-medium tracking-wide text-cyan-300/90 mb-4">
                Transform Ideas into Intelligence.
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-semibold tracking-tight leading-[1.08] text-white max-w-2xl">
                Your Ideas. Intelligently Structured.
              </h1>
              <p className="mt-6 text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                An academic writing and research workspace combining exact-word essay outlining,
                source-grounded research, evidence-based claim checking, visual concept mapping,
                and focused document editing.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-6 py-3 text-sm font-medium text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Open Workspace</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-white/[0.03] px-5 py-3 text-sm font-medium text-slate-100 hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0"
                >
                  Sign In
                </button>
                <PWAInstallButton />
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                <span>Google Gemini Backend</span>
                <span aria-hidden="true">·</span>
                <span>Firebase Auth &amp; Firestore</span>
                <span aria-hidden="true">·</span>
                <span>PDF, DOCX &amp; Markdown Export</span>
                <span aria-hidden="true">·</span>
                <span>Dark &amp; Light Themes</span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7 }}
              className="lg:col-span-5 flex flex-col items-center justify-center"
            >
              <IntelligenceOrb size={270} />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Interactive Product Demonstration (Real Exact-Word Allocator) */}
      <section id="preview" className="mx-auto max-w-7xl px-5 sm:px-8 py-20 border-t border-white/[0.06]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              Try exact section word budgeting
            </h2>
            <p className="mt-4 text-slate-300 text-[15px] leading-relaxed">
              Every EssayCraft AI outline runs through deterministic apportionment so section
              targets add up exactly to your requested total — zero rounding drift.
            </p>

            <div className="mt-8 space-y-5">
              <div>
                <div className="flex items-center justify-between text-sm mb-2">
                  <label htmlFor="demo-word-limit" className="text-slate-200 font-medium">
                    Target Word Limit
                  </label>
                  <span className="font-mono tabular-nums text-cyan-300 font-medium">
                    {demoWords.toLocaleString()} words
                  </span>
                </div>
                <input
                  id="demo-word-limit"
                  type="range"
                  min={400}
                  max={4000}
                  step={50}
                  value={demoWords}
                  onChange={(e) => setDemoWords(Number(e.target.value))}
                  className="w-full accent-violet-500 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="demo-essay-type" className="block text-sm font-medium text-slate-200 mb-1.5">
                    Essay Type
                  </label>
                  <select
                    id="demo-essay-type"
                    value={demoType}
                    onChange={(e) => setDemoType(e.target.value as EssayType)}
                    className="w-full rounded-lg border border-slate-700 bg-[#0E1424] px-3 py-2 text-sm text-white focus:border-violet-500"
                  >
                    {ESSAY_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="demo-body-count" className="block text-sm font-medium text-slate-200 mb-1.5">
                    Body Paragraphs
                  </label>
                  <select
                    id="demo-body-count"
                    value={demoBodies}
                    onChange={(e) => setDemoBodies(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-[#0E1424] px-3 py-2 text-sm text-white focus:border-violet-500"
                  >
                    {[2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} paragraphs
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0E1424]/90 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
                <div>
                  <h3 className="text-base font-semibold text-white">{demoType} Essay Blueprint</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Live preview of EssayCraft AI word allocation
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-mono tabular-nums text-sm font-semibold text-cyan-300">
                    {demoSum.toLocaleString()} / {demoWords.toLocaleString()} words
                  </div>
                  <div className="text-[11px] text-slate-400">Exact sum verified</div>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                {demoAllocation.map((sec) => (
                  <div key={sec.label}>
                    <div className="flex items-center justify-between text-sm mb-1.5">
                      <span className="text-slate-200">{sec.label}</span>
                      <span className="font-mono tabular-nums text-xs text-slate-300">
                        {sec.words.toLocaleString()} words · {sec.pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-300"
                        style={{ width: `${Math.max(4, sec.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-slate-800 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-400">
                Ready to generate full arguments, evidence prompts, and transitions?
              </span>
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-violet-400 hover:text-violet-300 whitespace-nowrap shrink-0"
              >
                <span>Generate Outline</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Features Overview */}
      <section id="features" className="mx-auto max-w-7xl px-5 sm:px-8 py-20 border-t border-white/[0.06]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end mb-14">
          <div className="lg:col-span-7">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              One unified workspace for rigorous academic work
            </h2>
            <p className="mt-4 text-slate-300 text-[15px] max-w-2xl leading-relaxed">
              Twelve interconnected modules move you seamlessly from first research question to
              fact-checked draft and polished PDF or Word export.
            </p>
          </div>
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-xl border border-slate-800 aspect-[16/9]">
              <img
                src="/src/assets/images/essaycraft_research_visual_1797769999499.jpg"
                alt="Layered translucent glass sheets representing structured research"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="pt-5 border-t border-slate-800/80">
                <Icon className="w-5 h-5 text-cyan-400 mb-3.5" aria-hidden="true" />
                <h3 className="text-lg font-semibold text-white">{f.title}</h3>
                <p className="mt-2 text-sm text-slate-400 leading-relaxed">{f.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-5 sm:px-8 py-20 border-t border-white/[0.06]">
        <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white mb-12">
          How it works
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {[
            {
              step: '01. Frame & Structure',
              body: 'Define your essay topic, word limit, academic level, tone, and citation style. Generate an exact-budget outline with thesis, arguments, counterarguments, and independent writing guidance.',
            },
            {
              step: '02. Research & Verify',
              body: 'Run source-grounded research briefings and submit factual claims to the Truth Engine. Inspect real clickable links, note contradictions, and map ideas visually on the Knowledge Canvas.',
            },
            {
              step: '03. Write & Export',
              body: 'Draft in the split-screen Writing Studio with section word targets, autosave, version snapshots, and educational feedback. Export directly to PDF, DOCX, Markdown, or plain text.',
            },
          ].map((item) => (
            <div key={item.step}>
              <h3 className="font-display text-xl font-semibold text-white">{item.step}</h3>
              <p className="mt-3 text-sm text-slate-400 leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>

        {/* Supported Devices */}
        <div className="mt-16 pt-10 border-t border-slate-800/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div>
            <h3 className="text-base font-semibold text-white">Designed for every screen</h3>
            <p className="text-sm text-slate-400 mt-1">
              Responsive Progressive Web App tested across modern desktop, tablet, and mobile browsers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-300">
            <span className="inline-flex items-center gap-2"><Monitor className="w-4 h-4 text-slate-400" /> Desktop</span>
            <span className="inline-flex items-center gap-2"><Laptop className="w-4 h-4 text-slate-400" /> Laptop</span>
            <span className="inline-flex items-center gap-2"><Tablet className="w-4 h-4 text-slate-400" /> Tablet</span>
            <span className="inline-flex items-center gap-2"><Smartphone className="w-4 h-4 text-slate-400" /> Mobile</span>
          </div>
        </div>
      </section>

      {/* Privacy & Academic Integrity Strip */}
      <section className="mx-auto max-w-7xl px-5 sm:px-8 py-14 border-t border-white/[0.06]">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="flex items-start gap-4">
            <Lock className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold text-white">Private by default</h3>
              <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
                Documents and conversations belong strictly to your account. Export all personal
                data or delete your account anytime from Settings.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <Scale className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold text-white">Built for genuine learning</h3>
              <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
                No fake plagiarism scores, no fabricated references, and no hidden replacements.
                Every suggestion explains the reasoning behind it.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-4xl px-5 sm:px-8 py-20 border-t border-white/[0.06]">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-white mb-8">
          Frequently asked questions
        </h2>
        <div className="divide-y divide-slate-800">
          {FAQS.map((item, idx) => {
            const expanded = openFaq === idx;
            return (
              <div key={item.q} className="py-5">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenFaq(expanded ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 text-left text-base font-medium text-white hover:text-cyan-300 transition-colors"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${
                      expanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {expanded && (
                  <p className="mt-3 text-sm text-slate-400 leading-relaxed max-w-3xl">{item.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Clean Footer */}
      <footer className="border-t border-white/[0.07] bg-[#060910] py-12">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex items-center gap-3">
            <EssayCraftLogo size={24} />
            <div>
              <p className="text-sm font-semibold text-white">EssayCraft AI</p>
              <p className="text-xs text-slate-400">Transform Ideas into Intelligence.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-400">
            <button type="button" onClick={() => onOpenInfo('about')} className="hover:text-white transition-colors">
              About
            </button>
            <button type="button" onClick={() => onOpenInfo('privacy')} className="hover:text-white transition-colors">
              Privacy Policy
            </button>
            <button type="button" onClick={() => onOpenInfo('terms')} className="hover:text-white transition-colors">
              Terms of Service
            </button>
            <button type="button" onClick={() => onOpenInfo('contact')} className="hover:text-white transition-colors">
              Contact &amp; Feedback
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
