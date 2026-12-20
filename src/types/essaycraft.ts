import type { VisualBlock } from './visual';

export type ThemeMode = 'dark' | 'light' | 'system';

export type WorkspaceModule =
  | 'home'
  | 'assistant'
  | 'outline'
  | 'research'
  | 'truth'
  | 'canvas'
  | 'writing'
  | 'ideas'
  | 'professor'
  | 'documents'
  | 'analytics'
  | 'library'
  | 'settings'
  | 'admin';

export type AIModeId =
  | 'quick'
  | 'detailed'
  | 'research'
  | 'brainstorm'
  | 'critical'
  | 'outline'
  | 'verify'
  | 'study'
  | 'simplified'
  | 'professional';

export interface AIModeDefinition {
  id: AIModeId;
  label: string;
  shortLabel: string;
  description: string;
  usesSearch?: boolean;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
}

export const AI_MODES: AIModeDefinition[] = [
  {
    id: 'quick',
    label: 'Quick Response',
    shortLabel: 'Quick',
    description: 'Concise, direct answers for rapid clarification.',
    thinkingLevel: 'low',
  },
  {
    id: 'detailed',
    label: 'Detailed Explanation',
    shortLabel: 'Detailed',
    description: 'Thorough academic breakdown with examples and nuances.',
    thinkingLevel: 'medium',
  },
  {
    id: 'research',
    label: 'Academic Research',
    shortLabel: 'Research',
    description: 'Source-grounded investigation using live web search.',
    usesSearch: true,
    thinkingLevel: 'medium',
  },
  {
    id: 'brainstorm',
    label: 'Creative Brainstorming',
    shortLabel: 'Brainstorm',
    description: 'Fresh angles, thesis ideas, and counter-perspectives.',
    thinkingLevel: 'low',
  },
  {
    id: 'critical',
    label: 'Critical Analysis',
    shortLabel: 'Critical',
    description: 'Evaluates assumptions, evidence strength, and counterarguments.',
    thinkingLevel: 'high',
  },
  {
    id: 'outline',
    label: 'Essay Outline',
    shortLabel: 'Outline',
    description: 'Structures claims, evidence, and balanced paragraph plans.',
    thinkingLevel: 'medium',
  },
  {
    id: 'verify',
    label: 'Fact Verification',
    shortLabel: 'Verify',
    description: 'Extracts factual claims and checks them against search results.',
    usesSearch: true,
    thinkingLevel: 'medium',
  },
  {
    id: 'study',
    label: 'Study and Learn',
    shortLabel: 'Study',
    description: 'Teaches concepts step-by-step with self-check questions.',
    thinkingLevel: 'low',
  },
  {
    id: 'simplified',
    label: 'Simplified Explanation',
    shortLabel: 'Simple',
    description: 'Plain-language explanation accessible to beginners.',
    thinkingLevel: 'minimal',
  },
  {
    id: 'professional',
    label: 'Professional Writing',
    shortLabel: 'Pro Writing',
    description: 'Polished scholarly tone, clear transitions, and precision.',
    thinkingLevel: 'medium',
  },
];

export const ESSAY_TYPES = [
  'Argumentative',
  'Descriptive',
  'Narrative',
  'Persuasive',
  'Analytical',
  'Expository',
  'Comparative',
  'Reflective',
  'Research-based',
] as const;

export type EssayType = (typeof ESSAY_TYPES)[number];

export const ACADEMIC_LEVELS = [
  'Middle School',
  'High School',
  'Undergraduate',
  'Graduate',
  'Doctoral / Researcher',
] as const;

export type AcademicLevel = (typeof ACADEMIC_LEVELS)[number];

export const WRITING_TONES = [
  'Academic & Formal',
  'Analytical & Objective',
  'Persuasive & Confident',
  'Reflective & Personal',
  'Clear & Accessible',
] as const;

export type WritingTone = (typeof WRITING_TONES)[number];

export const CITATION_STYLES = ['APA', 'MLA', 'Chicago', 'IEEE', 'Harvard'] as const;
export type CitationStyle = (typeof CITATION_STYLES)[number];

export const SUPPORTED_LANGUAGES = [
  'English',
  'Kannada',
  'Hindi',
  'Telugu',
  'Tamil',
  'Malayalam',
  'Marathi',
  'Bengali',
  'Spanish',
  'French',
  'German',
  'Japanese',
  'Arabic',
  'Portuguese',
] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export interface OutlineSection {
  id: string;
  role: 'introduction' | 'body' | 'counterargument' | 'conclusion';
  heading: string;
  allocatedWords: number;
  hook?: string;
  backgroundContext?: string;
  thesisStatement?: string;
  mainArgument: string;
  supportingPoints: string[];
  suggestedEvidence: string[];
  examples: string[];
  counterargument?: string;
  rebuttal?: string;
  transitionSentence: string;
  whyImportant: string;
  howToDevelop: string;
  draftText?: string;
}

export interface EssayOutline {
  id: string;
  topic: string;
  wordLimit: number;
  essayType: EssayType;
  academicLevel: AcademicLevel;
  language: SupportedLanguage;
  tone: WritingTone;
  bodyParagraphCount: number;
  citationStyle: CitationStyle;
  additionalInstructions: string;
  suggestedTitle: string;
  topicExplanation: string;
  essayObjective: string;
  introductionHook: string;
  backgroundContext: string;
  thesisStatement: string;
  sections: OutlineSection[];
  conclusionTakeaway: string;
  researchSuggestions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface GroundedSource {
  title: string;
  url: string;
  publisher?: string;
  author?: string;
  publishedDate?: string;
  snippet?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: AIModeId;
  language?: string;
  attachmentName?: string;
  attachmentKind?: 'file' | 'image';
  sources?: GroundedSource[];
  visuals?: VisualBlock[];
  feedback?: 'up' | 'down' | null;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  mode: AIModeId;
  pinned: boolean;
  archived: boolean;
  trashed: boolean;
  messages: ChatMessage[];
  updatedAt: string;
  createdAt: string;
}

export type VerificationStatus =
  | 'Supported by evidence'
  | 'Partially supported'
  | 'Contradicted'
  | 'Insufficient evidence'
  | 'Not independently checked';

export interface VerificationClaim {
  id: string;
  claim: string;
  claimType: 'factual' | 'opinion' | 'interpretation';
  status: VerificationStatus;
  outdatedWarning?: string;
  evidenceSummary: string;
  explanation: string;
  suggestedCorrection?: string;
  sources: GroundedSource[];
  checkedAt: string;
}

export interface ResearchReport {
  id: string;
  query: string;
  subtopics: string[];
  summary: string;
  comparativeFindings: string;
  contradictions: string;
  limitations: string;
  furtherResearch: string[];
  sources: GroundedSource[];
  searchPerformed: boolean;
  createdAt: string;
}

export interface KnowledgeNodeData {
  id: string;
  label: string;
  category: 'topic' | 'argument' | 'evidence' | 'counter' | 'question' | 'concept';
  explanation: string;
  parentId?: string;
}

export interface KnowledgeEdgeData {
  id: string;
  source: string;
  target: string;
  label: string;
}

export interface KnowledgeMapRecord {
  id: string;
  title: string;
  topic: string;
  nodes: KnowledgeNodeData[];
  edges: KnowledgeEdgeData[];
  updatedAt: string;
  createdAt: string;
}

export interface DocumentVersion {
  id: string;
  label: string;
  contentHtml: string;
  wordCount: number;
  savedAt: string;
}

export interface WritingDocument {
  id: string;
  title: string;
  folder: string;
  tags: string[];
  favorite: boolean;
  archived: boolean;
  trashed: boolean;
  contentHtml: string;
  outlineSections: OutlineSection[];
  targetWords: number;
  wordCount: number;
  citationStyle: CitationStyle;
  references: CitationRecord[];
  versions: DocumentVersion[];
  shareEnabled?: boolean;
  shareRole?: 'viewer' | 'editor';
  updatedAt: string;
  createdAt: string;
}

export interface CitationRecord {
  id: string;
  title: string;
  author: string;
  year: string;
  publisher: string;
  url: string;
  notes?: string;
}

export interface BrainstormResult {
  id: string;
  seedTopic: string;
  alternativeTopics: string[];
  creativePerspectives: string[];
  researchQuestions: string[];
  thesisIdeas: string[];
  arguments: string[];
  counterarguments: string[];
  examples: string[];
  keywords: string[];
  conceptRelationships: Array<{ from: string; relation: string; to: string }>;
  suggestedStructure: string;
  createdAt: string;
}

export interface WritingAnalysisIssue {
  id: string;
  category:
    | 'Grammar'
    | 'Spelling'
    | 'Clarity'
    | 'Logical flow'
    | 'Repetition'
    | 'Sentence structure'
    | 'Vocabulary'
    | 'Readability'
    | 'Argument consistency'
    | 'Thesis alignment'
    | 'Missing evidence'
    | 'Citation completeness';
  severity: 'high' | 'medium' | 'low';
  excerpt: string;
  explanation: string;
  suggestion: string;
}

export interface WritingAnalysisResult {
  summary: string;
  readabilityNote: string;
  strengths: string[];
  estimatedRubricNote: string;
  issues: WritingAnalysisIssue[];
  checkedAt: string;
}

export interface ProfessorResult {
  topic: string;
  explanation: string;
  stepByStep: string[];
  simpleExamples: string[];
  revisionNotes: string[];
  flashcards: Array<{ front: string; back: string }>;
  practiceQuestions: Array<{ question: string; hint: string; answer: string }>;
  quiz: Array<{
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  emailVerified: boolean;
  preferredLanguage: SupportedLanguage;
  academicLevel: AcademicLevel;
  defaultCitationStyle: CitationStyle;
  writingGoalWords: number;
  reduceMotion: boolean;
  fontSizeScale: 'normal' | 'large' | 'xlarge';
  isAdmin?: boolean;
  createdAt: string;
}
