import type {
  AIModeId,
  BrainstormResult,
  ChatMessage,
  Conversation,
  EssayOutline,
  KnowledgeMapRecord,
  OutlineSection,
  ResearchReport,
  SupportedLanguage,
  ThemeMode,
  VerificationClaim,
  WorkspaceModule,
  WritingDocument,
} from '../types/essaycraft';
import type { SavedVisual, VisualBlock } from '../types/visual';

export interface StoredWorkspaceState {
  ownerUid?: string | null;
  theme: ThemeMode;
  language: SupportedLanguage;
  activeModule?: WorkspaceModule;
  activeConversationId?: string | null;
  conversations: Conversation[];
  outlines: EssayOutline[];
  documents: WritingDocument[];
  researchReports: ResearchReport[];
  verifications: VerificationClaim[];
  knowledgeMaps: KnowledgeMapRecord[];
  brainstorms: BrainstormResult[];
  savedVisuals: SavedVisual[];
}

export const VALID_WORKSPACE_MODULES = new Set<WorkspaceModule>([
  'home',
  'assistant',
  'outline',
  'research',
  'truth',
  'canvas',
  'writing',
  'ideas',
  'professor',
  'documents',
  'analytics',
  'library',
  'settings',
  'admin',
]);

export const DEFAULT_WORKSPACE_STATE: StoredWorkspaceState = {
  ownerUid: null,
  theme: 'dark',
  language: 'English',
  activeModule: 'home',
  activeConversationId: null,
  conversations: [],
  outlines: [],
  documents: [],
  researchReports: [],
  verifications: [],
  knowledgeMaps: [],
  brainstorms: [],
  savedVisuals: [],
};

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function asIso(val: unknown, fallback: string): string {
  return typeof val === 'string' && val.trim() ? val : fallback;
}

function asStringArray(val: unknown): string[] {
  return Array.isArray(val) ? val.filter((x): x is string => typeof x === 'string') : [];
}

function isValidVisualBlock(val: unknown): val is VisualBlock {
  if (!isPlainRecord(val)) return false;
  return typeof val.kind === 'string' && typeof val.title === 'string';
}

function normalizeMessages(raw: unknown, fallbackNow: string): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const out: ChatMessage[] = [];
  for (const item of raw) {
    if (!isPlainRecord(item)) continue;
    const role = item.role === 'user' || item.role === 'assistant' ? item.role : null;
    if (!role) continue;
    const visuals = Array.isArray(item.visuals) ? item.visuals.filter(isValidVisualBlock) : undefined;
    out.push({
      ...(item as unknown as ChatMessage),
      id: typeof item.id === 'string' && item.id ? item.id : `msg-${out.length}`,
      role,
      content: typeof item.content === 'string' ? item.content : '',
      createdAt: asIso(item.createdAt, fallbackNow),
      ...(visuals && visuals.length > 0 ? { visuals } : {}),
    });
  }
  return out;
}

function normalizeOutlineSections(raw: unknown): OutlineSection[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isPlainRecord)
    .map((sec, idx) => ({
      ...(sec as unknown as OutlineSection),
      id: typeof sec.id === 'string' && sec.id ? sec.id : `sec-${idx}`,
      role:
        sec.role === 'introduction' ||
        sec.role === 'body' ||
        sec.role === 'counterargument' ||
        sec.role === 'conclusion'
          ? sec.role
          : 'body',
      heading: typeof sec.heading === 'string' ? sec.heading : `Section ${idx + 1}`,
      allocatedWords:
        typeof sec.allocatedWords === 'number' && Number.isFinite(sec.allocatedWords)
          ? sec.allocatedWords
          : 0,
      mainArgument: typeof sec.mainArgument === 'string' ? sec.mainArgument : '',
      supportingPoints: asStringArray(sec.supportingPoints),
      suggestedEvidence: asStringArray(sec.suggestedEvidence),
      examples: asStringArray(sec.examples),
      transitionSentence: typeof sec.transitionSentence === 'string' ? sec.transitionSentence : '',
      whyImportant: typeof sec.whyImportant === 'string' ? sec.whyImportant : '',
      howToDevelop: typeof sec.howToDevelop === 'string' ? sec.howToDevelop : '',
    }));
}

/**
 * Safely normalizes cached workspace state read from localStorage (or legacy schemas)
 * so corrupted, partial, or unexpected payloads can never crash React during hydration or rendering.
 */
export function normalizeWorkspaceState(raw: unknown): StoredWorkspaceState {
  if (!isPlainRecord(raw)) {
    return { ...DEFAULT_WORKSPACE_STATE };
  }

  const now = new Date(0).toISOString();
  const theme: ThemeMode =
    raw.theme === 'dark' || raw.theme === 'light' || raw.theme === 'system' ? raw.theme : 'dark';
  const language: SupportedLanguage =
    typeof raw.language === 'string' && raw.language.trim()
      ? (raw.language as SupportedLanguage)
      : 'English';
  const activeModule: WorkspaceModule =
    typeof raw.activeModule === 'string' && VALID_WORKSPACE_MODULES.has(raw.activeModule as WorkspaceModule)
      ? (raw.activeModule as WorkspaceModule)
      : 'home';

  const conversations: Conversation[] = Array.isArray(raw.conversations)
    ? raw.conversations.filter(isPlainRecord).reduce<Conversation[]>((acc, item) => {
        if (typeof item.id !== 'string' || !item.id) return acc;
        acc.push({
          id: item.id,
          title: typeof item.title === 'string' && item.title ? item.title : 'Untitled Session',
          mode: (typeof item.mode === 'string' && item.mode ? item.mode : 'detailed') as AIModeId,
          pinned: Boolean(item.pinned),
          archived: Boolean(item.archived),
          trashed: Boolean(item.trashed),
          messages: normalizeMessages(item.messages, now),
          createdAt: asIso(item.createdAt, now),
          updatedAt: asIso(item.updatedAt, asIso(item.createdAt, now)),
        });
        return acc;
      }, [])
    : [];

  const activeConversationId =
    typeof raw.activeConversationId === 'string' &&
    conversations.some((c) => c.id === raw.activeConversationId && !c.trashed)
      ? raw.activeConversationId
      : null;

  const outlines: EssayOutline[] = Array.isArray(raw.outlines)
    ? raw.outlines.filter(isPlainRecord).reduce<EssayOutline[]>((acc, item) => {
        if (typeof item.id !== 'string' || !item.id) return acc;
        acc.push({
          ...(item as unknown as EssayOutline),
          id: item.id,
          topic: typeof item.topic === 'string' ? item.topic : 'Untitled Outline',
          suggestedTitle:
            typeof item.suggestedTitle === 'string'
              ? item.suggestedTitle
              : typeof item.topic === 'string'
                ? item.topic
                : 'Untitled Outline',
          wordLimit:
            typeof item.wordLimit === 'number' && Number.isFinite(item.wordLimit) ? item.wordLimit : 1000,
          sections: normalizeOutlineSections(item.sections),
          researchSuggestions: asStringArray(item.researchSuggestions),
          createdAt: asIso(item.createdAt, now),
          updatedAt: asIso(item.updatedAt, asIso(item.createdAt, now)),
        });
        return acc;
      }, [])
    : [];

  const documents: WritingDocument[] = Array.isArray(raw.documents)
    ? raw.documents.filter(isPlainRecord).reduce<WritingDocument[]>((acc, item) => {
        if (typeof item.id !== 'string' || !item.id) return acc;
        acc.push({
          ...(item as unknown as WritingDocument),
          id: item.id,
          title: typeof item.title === 'string' && item.title ? item.title : 'Untitled Draft',
          folder: typeof item.folder === 'string' ? item.folder : 'Essays',
          tags: asStringArray(item.tags),
          favorite: Boolean(item.favorite),
          archived: Boolean(item.archived),
          trashed: Boolean(item.trashed),
          contentHtml: typeof item.contentHtml === 'string' ? item.contentHtml : '',
          outlineSections: normalizeOutlineSections(item.outlineSections),
          targetWords:
            typeof item.targetWords === 'number' && Number.isFinite(item.targetWords)
              ? item.targetWords
              : 1000,
          wordCount:
            typeof item.wordCount === 'number' && Number.isFinite(item.wordCount) ? item.wordCount : 0,
          citationStyle:
            item.citationStyle === 'APA' ||
            item.citationStyle === 'MLA' ||
            item.citationStyle === 'Chicago' ||
            item.citationStyle === 'IEEE' ||
            item.citationStyle === 'Harvard'
              ? item.citationStyle
              : 'APA',
          references: Array.isArray(item.references) ? (item.references.filter(isPlainRecord) as never) : [],
          versions: Array.isArray(item.versions) ? (item.versions.filter(isPlainRecord) as never) : [],
          createdAt: asIso(item.createdAt, now),
          updatedAt: asIso(item.updatedAt, asIso(item.createdAt, now)),
        });
        return acc;
      }, [])
    : [];

  const researchReports: ResearchReport[] = Array.isArray(raw.researchReports)
    ? raw.researchReports.filter(isPlainRecord).reduce<ResearchReport[]>((acc, item) => {
        if (typeof item.id !== 'string' || !item.id) return acc;
        acc.push({
          ...(item as unknown as ResearchReport),
          id: item.id,
          query: typeof item.query === 'string' ? item.query : '',
          subtopics: asStringArray(item.subtopics),
          summary: typeof item.summary === 'string' ? item.summary : '',
          comparativeFindings:
            typeof item.comparativeFindings === 'string' ? item.comparativeFindings : '',
          contradictions: typeof item.contradictions === 'string' ? item.contradictions : '',
          limitations: typeof item.limitations === 'string' ? item.limitations : '',
          furtherResearch: asStringArray(item.furtherResearch),
          sources: Array.isArray(item.sources) ? (item.sources.filter(isPlainRecord) as never) : [],
          searchPerformed: Boolean(item.searchPerformed),
          createdAt: asIso(item.createdAt, now),
        });
        return acc;
      }, [])
    : [];

  const verifications: VerificationClaim[] = Array.isArray(raw.verifications)
    ? raw.verifications.filter(isPlainRecord).reduce<VerificationClaim[]>((acc, item) => {
        if (typeof item.id !== 'string' || !item.id) return acc;
        acc.push({
          ...(item as unknown as VerificationClaim),
          id: item.id,
          claim: typeof item.claim === 'string' ? item.claim : '',
          sources: Array.isArray(item.sources) ? (item.sources.filter(isPlainRecord) as never) : [],
          checkedAt: asIso(item.checkedAt, now),
        });
        return acc;
      }, [])
    : [];

  const knowledgeMaps: KnowledgeMapRecord[] = Array.isArray(raw.knowledgeMaps)
    ? raw.knowledgeMaps.filter(isPlainRecord).reduce<KnowledgeMapRecord[]>((acc, item) => {
        if (typeof item.id !== 'string' || !item.id) return acc;
        acc.push({
          ...(item as unknown as KnowledgeMapRecord),
          id: item.id,
          title: typeof item.title === 'string' ? item.title : 'Concept Map',
          topic: typeof item.topic === 'string' ? item.topic : '',
          nodes: Array.isArray(item.nodes) ? (item.nodes.filter(isPlainRecord) as never) : [],
          edges: Array.isArray(item.edges) ? (item.edges.filter(isPlainRecord) as never) : [],
          createdAt: asIso(item.createdAt, now),
          updatedAt: asIso(item.updatedAt, asIso(item.createdAt, now)),
        });
        return acc;
      }, [])
    : [];

  const brainstorms: BrainstormResult[] = Array.isArray(raw.brainstorms)
    ? raw.brainstorms.filter(isPlainRecord).reduce<BrainstormResult[]>((acc, item) => {
        if (typeof item.id !== 'string' || !item.id) return acc;
        acc.push({
          ...(item as unknown as BrainstormResult),
          id: item.id,
          seedTopic: typeof item.seedTopic === 'string' ? item.seedTopic : '',
          createdAt: asIso(item.createdAt, now),
        });
        return acc;
      }, [])
    : [];

  const savedVisuals: SavedVisual[] = Array.isArray(raw.savedVisuals)
    ? raw.savedVisuals.filter(isPlainRecord).reduce<SavedVisual[]>((acc, item) => {
        if (typeof item.id !== 'string' || !item.id) return acc;
        if (!isValidVisualBlock(item.block)) return acc;
        acc.push({
          id: item.id,
          savedAt: asIso(item.savedAt, now),
          ...(typeof item.sourceConversationId === 'string'
            ? { sourceConversationId: item.sourceConversationId }
            : {}),
          block: item.block,
        });
        return acc;
      }, [])
    : [];

  return {
    ownerUid: typeof raw.ownerUid === 'string' ? raw.ownerUid : null,
    theme,
    language,
    activeModule,
    activeConversationId,
    conversations,
    outlines,
    documents,
    researchReports,
    verifications,
    knowledgeMaps,
    brainstorms,
    savedVisuals,
  };
}
