import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  saveConversationHeader,
  saveConversationMessage,
  deleteConversationFromCloud,
  deleteConversationMessagesFromCloud,
  loadConversationsFromCloud,
  saveDocumentToCloud,
  saveKnowledgeMapToCloud,
  saveOutlineToCloud,
  saveResearchReportToCloud,
  saveVerificationToCloud,
  loadDocumentsFromCloud,
  loadOutlinesFromCloud,
  deleteCloudRecord,
} from '../services/firestoreStore';
import { useAuth } from './AuthContext';
import type {
  AIModeId,
  BrainstormResult,
  Conversation,
  EssayOutline,
  KnowledgeMapRecord,
  ResearchReport,
  SupportedLanguage,
  ThemeMode,
  VerificationClaim,
  WorkspaceModule,
  WritingDocument,
} from '../types/essaycraft';
import type { SavedVisual, VisualBlock } from '../types/visual';
import {
  DEFAULT_WORKSPACE_STATE,
  normalizeWorkspaceState,
  type StoredWorkspaceState,
} from '../utils/workspaceState';

const STORAGE_KEY = 'essaycraft_workspace_v1';

type StoredState = StoredWorkspaceState;

function readLocalState(): StoredState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_WORKSPACE_STATE };
    return normalizeWorkspaceState(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_WORKSPACE_STATE };
  }
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface WorkspaceContextValue {
  activeModule: WorkspaceModule;
  setActiveModule: (m: WorkspaceModule) => void;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  language: SupportedLanguage;
  setLanguage: (l: SupportedLanguage) => void;
  conversations: Conversation[];
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  upsertConversation: (
    conv: Conversation,
    options?: {
      syncCloud?: boolean;
      syncMessages?: boolean;
      syncMessageIds?: string[];
      removedMessageIds?: string[];
    }
  ) => void;
  deleteConversation: (id: string) => void;
  outlines: EssayOutline[];
  activeOutlineId: string | null;
  setActiveOutlineId: (id: string | null) => void;
  saveOutline: (outline: EssayOutline) => void;
  deleteOutline: (id: string) => void;
  documents: WritingDocument[];
  activeDocumentId: string | null;
  setActiveDocumentId: (id: string | null) => void;
  saveDocument: (docItem: WritingDocument, options?: { immediateCloud?: boolean }) => void;
  deleteDocument: (id: string) => void;
  createDocumentFromOutline: (outline: EssayOutline) => WritingDocument;
  researchReports: ResearchReport[];
  saveResearchReport: (report: ResearchReport) => void;
  verifications: VerificationClaim[];
  saveVerifications: (claims: VerificationClaim[]) => void;
  knowledgeMaps: KnowledgeMapRecord[];
  saveKnowledgeMap: (map: KnowledgeMapRecord) => void;
  brainstorms: BrainstormResult[];
  saveBrainstorm: (res: BrainstormResult) => void;
  savedVisuals: SavedVisual[];
  saveVisual: (block: VisualBlock, sourceConversationId?: string) => void;
  deleteSavedVisual: (id: string) => void;
  pendingPrompt: string | null;
  setPendingPrompt: (p: string | null) => void;
  pendingMode: AIModeId | null;
  setPendingMode: (m: AIModeId | null) => void;
  pendingAutoSubmit: boolean;
  setPendingAutoSubmit: (auto: boolean) => void;
  pendingOutlineTopic: string | null;
  setPendingOutlineTopic: (t: string | null) => void;
  pendingDocumentFile: File | null;
  setPendingDocumentFile: (f: File | null) => void;
  rightPanelTab: 'outline' | 'editor' | 'sources' | 'verify';
  setRightPanelTab: (t: 'outline' | 'editor' | 'sources' | 'verify') => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  exportAllPersonalData: () => string;
  toast: string | null;
  showToast: (msg: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady } = useAuth();
  const [state, setState] = useState<StoredState>(() => readLocalState());
  const activeModule: WorkspaceModule = state.activeModule || 'home';
  const activeConversationId: string | null = state.activeConversationId ?? null;
  const [activeOutlineId, setActiveOutlineId] = useState<string | null>(null);
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);

  const setActiveModule = useCallback((m: WorkspaceModule) => {
    setState((prev) => (prev.activeModule === m ? prev : { ...prev, activeModule: m }));
  }, []);

  const setActiveConversationId = useCallback((id: string | null) => {
    setState((prev) => (prev.activeConversationId === id ? prev : { ...prev, activeConversationId: id }));
  }, []);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [pendingMode, setPendingMode] = useState<AIModeId | null>(null);
  const [pendingAutoSubmit, setPendingAutoSubmit] = useState(false);
  const [pendingOutlineTopic, setPendingOutlineTopic] = useState<string | null>(null);
  const [pendingDocumentFile, setPendingDocumentFile] = useState<File | null>(null);
  const [rightPanelTab, setRightPanelTab] = useState<'outline' | 'editor' | 'sources' | 'verify'>('outline');
  const [commandOpen, setCommandOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const docSyncTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Clear pending debounced cloud timers on unmount
  useEffect(() => {
    const timers = docSyncTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  // Persist local offline cache safely
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  // Apply dual theme cleanly
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldBeDark = state.theme === 'dark' || (state.theme === 'system' && prefersDark);
      root.classList.toggle('dark', shouldBeDark);
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [state.theme]);

  // Hydrate cloud outlines, documents, and conversations once signed in (and isolate by UID)
  useEffect(() => {
    if (!authReady) return;
    if (!user) return;
    let cancelled = false;
    void (async () => {
      try {
        const [cloudOutlines, cloudDocs, cloudConversations] = await Promise.all([
          loadOutlinesFromCloud().catch(() => []),
          loadDocumentsFromCloud().catch(() => []),
          loadConversationsFromCloud().catch(() => []),
        ]);
        if (cancelled) return;
        setState((prev) => {
          const isDifferentOwner = Boolean(prev.ownerUid && prev.ownerUid !== user.uid);
          const baseOutlines = isDifferentOwner ? [] : prev.outlines;
          const baseDocs = isDifferentOwner ? [] : prev.documents;
          const baseConvs = isDifferentOwner ? [] : prev.conversations;

          const outlineMap = new Map(baseOutlines.map((o) => [o.id, o]));
          for (const o of cloudOutlines) outlineMap.set(o.id, o);

          const docMap = new Map(baseDocs.map((d) => [d.id, d]));
          for (const d of cloudDocs) docMap.set(d.id, d);

          const convMap = new Map(baseConvs.map((c) => [c.id, c]));
          for (const cc of cloudConversations) {
            const local = convMap.get(cc.id);
            if (!local) {
              convMap.set(cc.id, cc);
            } else {
              // Keep whichever copy has more messages or newer timestamp
              const useCloud =
                cc.messages.length > local.messages.length ||
                (cc.messages.length === local.messages.length && cc.updatedAt >= local.updatedAt);
              convMap.set(cc.id, useCloud ? cc : { ...cc, ...local, messages: local.messages });
            }
          }

          return {
            ...prev,
            ownerUid: user.uid,
            activeConversationId: isDifferentOwner ? null : prev.activeConversationId,
            outlines: Array.from(outlineMap.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
            documents: Array.from(docMap.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
            conversations: Array.from(convMap.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
          };
        });
      } catch {
        // Offline / rule fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Ctrl+K / Cmd+K global command palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const setTheme = useCallback((theme: ThemeMode) => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const setLanguage = useCallback((language: SupportedLanguage) => {
    setState((prev) => ({ ...prev, language }));
  }, []);

  const upsertConversation = useCallback(
    (
      conv: Conversation,
      options?: {
        syncCloud?: boolean;
        syncMessages?: boolean;
        syncMessageIds?: string[];
        removedMessageIds?: string[];
      }
    ) => {
      setState((prev) => {
        const idx = prev.conversations.findIndex((c) => c.id === conv.id);
        const list =
          idx >= 0
            ? prev.conversations.map((c) => (c.id === conv.id ? conv : c))
            : [conv, ...prev.conversations];
        return {
          ...prev,
          ...(user ? { ownerUid: user.uid } : {}),
          conversations: list,
        };
      });
      if (user && options?.syncCloud !== false) {
        void (async () => {
          try {
            await saveConversationHeader(conv);
            if (options?.removedMessageIds && options.removedMessageIds.length > 0) {
              await deleteConversationMessagesFromCloud(conv.id, options.removedMessageIds);
            }
            if (options?.syncMessageIds && options.syncMessageIds.length > 0) {
              const idSet = new Set(options.syncMessageIds);
              for (const msg of conv.messages) {
                if (idSet.has(msg.id) && msg.content.trim()) {
                  await saveConversationMessage(conv.id, msg);
                }
              }
            } else if (options?.syncMessages) {
              for (const msg of conv.messages) {
                if (msg.content.trim()) {
                  await saveConversationMessage(conv.id, msg);
                }
              }
            }
          } catch {
            showToast('Chat saved locally — cloud sync will retry when available.');
          }
        })();
      }
    },
    [user, showToast]
  );

  const deleteConversation = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        activeConversationId: prev.activeConversationId === id ? null : prev.activeConversationId,
        conversations: prev.conversations.filter((c) => c.id !== id),
      }));
      if (user) void deleteConversationFromCloud(id).catch(() => {});
    },
    [user]
  );

  const saveOutline = useCallback(
    (outline: EssayOutline) => {
      setState((prev) => {
        const idx = prev.outlines.findIndex((o) => o.id === outline.id);
        const list =
          idx >= 0
            ? prev.outlines.map((o) => (o.id === outline.id ? outline : o))
            : [outline, ...prev.outlines];
        return { ...prev, outlines: list };
      });
      setActiveOutlineId(outline.id);
      if (user) {
        void saveOutlineToCloud(outline).catch(() => {
          showToast('Saved locally — cloud sync will retry when available.');
        });
      }
    },
    [user, showToast]
  );

  const deleteOutline = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, outlines: prev.outlines.filter((o) => o.id !== id) }));
      if (activeOutlineId === id) setActiveOutlineId(null);
      if (user) void deleteCloudRecord('outlines', id).catch(() => {});
    },
    [activeOutlineId, user]
  );

  const saveDocument = useCallback(
    (docItem: WritingDocument, options?: { immediateCloud?: boolean }) => {
      setState((prev) => {
        const idx = prev.documents.findIndex((d) => d.id === docItem.id);
        const list =
          idx >= 0
            ? prev.documents.map((d) => (d.id === docItem.id ? docItem : d))
            : [docItem, ...prev.documents];
        return { ...prev, documents: list };
      });
      setActiveDocumentId(docItem.id);
      if (!user) return;

      const timers = docSyncTimersRef.current;
      const existingTimer = timers.get(docItem.id);
      if (existingTimer) clearTimeout(existingTimer);

      if (options?.immediateCloud) {
        timers.delete(docItem.id);
        void saveDocumentToCloud(docItem).catch(() => {});
      } else {
        const timer = setTimeout(() => {
          timers.delete(docItem.id);
          void saveDocumentToCloud(docItem).catch(() => {});
        }, 1200);
        timers.set(docItem.id, timer);
      }
    },
    [user]
  );

  const deleteDocument = useCallback(
    (id: string) => {
      const existingTimer = docSyncTimersRef.current.get(id);
      if (existingTimer) {
        clearTimeout(existingTimer);
        docSyncTimersRef.current.delete(id);
      }
      setState((prev) => ({ ...prev, documents: prev.documents.filter((d) => d.id !== id) }));
      if (activeDocumentId === id) setActiveDocumentId(null);
      if (user) void deleteCloudRecord('documents', id).catch(() => {});
    },
    [activeDocumentId, user]
  );

  const createDocumentFromOutline = useCallback(
    (outline: EssayOutline): WritingDocument => {
      const now = new Date().toISOString();
      const titleText = outline.suggestedTitle || outline.topic;
      const htmlParts = [
        `<h1>${escapeHtml(titleText)}</h1>`,
        `<blockquote><strong>Thesis:</strong> ${escapeHtml(outline.thesisStatement)}</blockquote>`,
        ...outline.sections.map(
          (sec) =>
            `<h2>${escapeHtml(sec.heading)} (${sec.allocatedWords} target words)</h2><p>${escapeHtml(sec.mainArgument)}</p>`
        ),
      ];
      const docItem: WritingDocument = {
        id: `doc-${Date.now()}`,
        title: titleText,
        folder: outline.essayType,
        tags: [outline.essayType, outline.academicLevel],
        favorite: false,
        archived: false,
        trashed: false,
        contentHtml: htmlParts.join(''),
        outlineSections: outline.sections,
        targetWords: outline.wordLimit,
        wordCount: 0,
        citationStyle: outline.citationStyle,
        references: [],
        versions: [
          {
            id: `v-${Date.now()}`,
            label: 'Initial from outline',
            contentHtml: htmlParts.join(''),
            wordCount: 0,
            savedAt: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };
      saveDocument(docItem, { immediateCloud: true });
      setActiveModule('writing');
      showToast('Opened outline in Writing Studio');
      return docItem;
    },
    [saveDocument, showToast]
  );

  const saveResearchReport = useCallback(
    (report: ResearchReport) => {
      setState((prev) => ({ ...prev, researchReports: [report, ...prev.researchReports].slice(0, 30) }));
      if (user) void saveResearchReportToCloud(report).catch(() => {});
    },
    [user]
  );

  const saveVerifications = useCallback(
    (claims: VerificationClaim[]) => {
      setState((prev) => ({ ...prev, verifications: [...claims, ...prev.verifications].slice(0, 60) }));
      if (user) {
        for (const c of claims.slice(0, 8)) {
          void saveVerificationToCloud(c).catch(() => {});
        }
      }
    },
    [user]
  );

  const saveKnowledgeMap = useCallback(
    (map: KnowledgeMapRecord) => {
      setState((prev) => {
        const idx = prev.knowledgeMaps.findIndex((m) => m.id === map.id);
        const list =
          idx >= 0 ? prev.knowledgeMaps.map((m) => (m.id === map.id ? map : m)) : [map, ...prev.knowledgeMaps];
        return { ...prev, knowledgeMaps: list };
      });
      if (user) void saveKnowledgeMapToCloud(map).catch(() => {});
    },
    [user]
  );

  const saveBrainstorm = useCallback((res: BrainstormResult) => {
    setState((prev) => ({ ...prev, brainstorms: [res, ...prev.brainstorms].slice(0, 25) }));
  }, []);

  const saveVisual = useCallback(
    (block: VisualBlock, sourceConversationId?: string) => {
      const entry: SavedVisual = {
        id: `vis-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        savedAt: new Date().toISOString(),
        ...(sourceConversationId ? { sourceConversationId } : {}),
        block,
      };
      setState((prev) => ({
        ...prev,
        savedVisuals: [entry, ...(prev.savedVisuals || [])].slice(0, 60),
      }));
      showToast('Saved visual diagram to Library');
    },
    [showToast]
  );

  const deleteSavedVisual = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      savedVisuals: (prev.savedVisuals || []).filter((v) => v.id !== id),
    }));
  }, []);

  const exportAllPersonalData = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        accountEmail: user?.email || 'local-session',
        ...state,
      },
      null,
      2
    );
  }, [state, user]);

  return (
    <WorkspaceContext.Provider
      value={{
        activeModule,
        setActiveModule,
        theme: state.theme,
        setTheme,
        language: state.language,
        setLanguage,
        conversations: state.conversations,
        activeConversationId,
        setActiveConversationId,
        upsertConversation,
        deleteConversation,
        outlines: state.outlines,
        activeOutlineId,
        setActiveOutlineId,
        saveOutline,
        deleteOutline,
        documents: state.documents,
        activeDocumentId,
        setActiveDocumentId,
        saveDocument,
        deleteDocument,
        createDocumentFromOutline,
        researchReports: state.researchReports,
        saveResearchReport,
        verifications: state.verifications,
        saveVerifications,
        knowledgeMaps: state.knowledgeMaps,
        saveKnowledgeMap,
        brainstorms: state.brainstorms,
        saveBrainstorm,
        savedVisuals: state.savedVisuals || [],
        saveVisual,
        deleteSavedVisual,
        pendingPrompt,
        setPendingPrompt,
        pendingMode,
        setPendingMode,
        pendingAutoSubmit,
        setPendingAutoSubmit,
        pendingOutlineTopic,
        setPendingOutlineTopic,
        pendingDocumentFile,
        setPendingDocumentFile,
        rightPanelTab,
        setRightPanelTab,
        commandOpen,
        setCommandOpen,
        exportAllPersonalData,
        toast,
        showToast,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
