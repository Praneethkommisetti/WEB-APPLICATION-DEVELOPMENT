import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Paperclip,
  Pause,
  Pencil,
  Pin,
  Play,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { fetchFollowUpSuggestions, generateVisual, streamChat } from '../../services/aiClient';
import {
  AI_MODES,
  SUPPORTED_LANGUAGES,
  type AIModeId,
  type ChatMessage,
  type Conversation,
  type SupportedLanguage,
} from '../../types/essaycraft';
import type { VisualBlock } from '../../types/visual';
import {
  buildSuggestionContext,
  isDuplicatePendingSubmission,
  selectContextMessages,
} from '../../utils/chatContext';
import {
  detectVisualIntent,
  summarizeVisualsForContext,
} from '../../utils/visualIntent';
import { getSafeHttpUrl } from '../../utils/safeUrl';
import { MarkdownRenderer } from '../MarkdownRenderer';
import { VisualRenderer } from '../visuals/VisualRenderer';

const STARTER_SUGGESTIONS = [
  'Compare thesis strength in analytical vs argumentative essays',
  'Explain correlation vs causation with two research examples',
  'Suggest counterarguments for regulating social media algorithms',
];

type AllowedImageMime = 'image/png' | 'image/jpeg' | 'image/webp';
const ALLOWED_IMAGE_TYPES = new Set<string>(['image/png', 'image/jpeg', 'image/webp']);
const MAX_TEXT_FILE_BYTES = 1_500_000;
const MAX_IMAGE_FILE_BYTES = 2_400_000;

type ChatAttachment =
  | { name: string; kind: 'file'; text: string }
  | { name: string; kind: 'image'; base64: string; mimeType: AllowedImageMime; previewUrl: string };

interface FailedRequestSnapshot {
  conv: Conversation;
  userContent: string;
  baseMessages: ChatMessage[];
  mode: AIModeId;
  attachment: ChatAttachment | null;
}

export const AIAssistantModule: React.FC = () => {
  const {
    conversations,
    activeConversationId,
    setActiveConversationId,
    upsertConversation,
    deleteConversation,
    language,
    setLanguage,
    pendingPrompt,
    setPendingPrompt,
    pendingMode,
    setPendingMode,
    pendingAutoSubmit,
    setPendingAutoSubmit,
    saveVisual,
    showToast,
  } = useWorkspace();

  const [mode, setMode] = useState<AIModeId>('detailed');
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [generatingVisual, setGeneratingVisual] = useState(false);
  const [error, setError] = useState('');
  const [lastFailedPrompt, setLastFailedPrompt] = useState<FailedRequestSnapshot | null>(null);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [followUpsLoading, setFollowUpsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<{
    id: string;
    title: string;
    permanent: boolean;
  } | null>(null);
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [speechPaused, setSpeechPaused] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);
  const [filterTab, setFilterTab] = useState<'active' | 'pinned' | 'archived' | 'trashed'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const suggestAbortRef = useRef<AbortController | null>(null);
  const streamingRef = useRef(false);
  const autoSubmittedPromptRef = useRef<string | null>(null);
  const lastStreamTextRef = useRef('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const activeConv = conversations.find((c) => c.id === activeConversationId) || null;

  // Keep selected intelligence mode aligned when reopening a saved conversation
  useEffect(() => {
    if (activeConv?.mode) {
      setMode(activeConv.mode);
    }
  }, [activeConv?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-resize message input cleanly as users type multiline prompts
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [input]);

  // Smoothly scroll to latest message / streaming update / follow-up buttons
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: streaming ? 'auto' : 'smooth' });
  }, [activeConv?.messages.length, activeConv?.messages[activeConv.messages.length - 1]?.content?.length, streaming, followUps.length]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      suggestAbortRef.current?.abort();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const loadDynamicFollowUps = useCallback(
    async (topic: string, contextMessages: ChatMessage[]) => {
      suggestAbortRef.current?.abort();
      const ctrl = new AbortController();
      suggestAbortRef.current = ctrl;
      setFollowUpsLoading(true);
      try {
        const list = await fetchFollowUpSuggestions({
          topic,
          context: buildSuggestionContext(contextMessages, 2400),
          language,
          signal: ctrl.signal,
        });
        if (!ctrl.signal.aborted) {
          setFollowUps(list);
        }
      } catch {
        if (!ctrl.signal.aborted) {
          setFollowUps([]);
        }
      } finally {
        if (suggestAbortRef.current === ctrl) {
          suggestAbortRef.current = null;
          setFollowUpsLoading(false);
        }
      }
    },
    [language]
  );

  const stopGeneration = () => {
    abortRef.current?.abort();
  };

  const runCompletion = useCallback(
    async (
      conv: Conversation,
      userContent: string,
      baseMessages: ChatMessage[],
      overrideMode?: AIModeId,
      options?: {
        attachmentOverride?: ChatAttachment | null;
        removedMessageIds?: string[];
        forceVisual?: boolean;
        simplifyVisual?: boolean;
        regenerateVisual?: boolean;
        previousVisual?: VisualBlock;
      }
    ) => {
      if (streamingRef.current) return;
      const activeMode = overrideMode || mode;
      const activeAttachment =
        options?.attachmentOverride !== undefined ? options.attachmentOverride : attachment;
      const removedMessageIds = options?.removedMessageIds;

      setError('');
      setLastFailedPrompt(null);
      setFollowUps([]);
      suggestAbortRef.current?.abort();
      streamingRef.current = true;
      setStreaming(true);
      lastStreamTextRef.current = '';

      const assistantId = `msg-a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const placeholderAssistant: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        mode: activeMode,
        language,
        sources: [],
        createdAt: new Date().toISOString(),
      };

      const withPlaceholder: Conversation = {
        ...conv,
        mode: activeMode,
        messages: [...baseMessages, placeholderAssistant],
        updatedAt: new Date().toISOString(),
      };

      // Persist conversation header + latest user message once at request start
      const latestUserMsg = baseMessages[baseMessages.length - 1];
      upsertConversation(withPlaceholder, {
        syncCloud: true,
        syncMessageIds: latestUserMsg ? [latestUserMsg.id] : undefined,
        removedMessageIds,
      });
      setActiveConversationId(withPlaceholder.id);
      setAttachment(null);

      const controller = new AbortController();
      abortRef.current = controller;

      let accText = '';

      // Locate last rendered visual & prior user topic for context-aware visual follow-ups
      const priorMessages = baseMessages.slice(0, -1);
      const lastVisualMsg = [...priorMessages].reverse().find((m) => m.visuals && m.visuals.length > 0);
      const lastVisual = options?.previousVisual || lastVisualMsg?.visuals?.[0];
      const lastUserTopicMsg = [...priorMessages].reverse().find((m) => m.role === 'user');
      const visualIntent = detectVisualIntent(
        userContent,
        lastUserTopicMsg?.content,
        Boolean(lastVisual)
      );
      const shouldGenerateVisual =
        Boolean(options?.forceVisual) ||
        Boolean(options?.simplifyVisual) ||
        Boolean(options?.regenerateVisual) ||
        visualIntent.wantsVisual;

      try {
        const contextInput = baseMessages.map((m) => {
          if (m.role === 'assistant' && m.visuals && m.visuals.length > 0) {
            const summary = summarizeVisualsForContext(m.visuals);
            return {
              role: m.role,
              content: summary ? `${m.content}\n\n${summary}` : m.content,
            };
          }
          return { role: m.role, content: m.content };
        });
        const contextMessages = selectContextMessages(contextInput, {
          maxMessages: 40,
          maxTotalChars: 48_000,
        });

        if (shouldGenerateVisual && !activeAttachment) {
          setGeneratingVisual(true);
          const ctxText = buildSuggestionContext(contextMessages.slice(-8), 2400);
          const res = await generateVisual({
            prompt: userContent,
            conversationContext: ctxText,
            previousUserTopic: lastUserTopicMsg?.content,
            previousVisual: lastVisual ? (lastVisual as unknown as Record<string, unknown>) : undefined,
            language,
            simplify: Boolean(options?.simplifyVisual || visualIntent.isSimplifyRequest),
            regenerate: Boolean(options?.regenerateVisual),
            signal: controller.signal,
          });
          const finalText = res.text?.trim() || 'Here is your visual explanation.';
          const completedAssistant: ChatMessage = {
            ...placeholderAssistant,
            content: finalText,
            visuals: res.visuals,
          };
          const completedMessages = [...baseMessages, completedAssistant];
          upsertConversation(
            {
              ...withPlaceholder,
              messages: completedMessages,
              updatedAt: new Date().toISOString(),
            },
            {
              syncCloud: true,
              syncMessageIds: [assistantId],
            }
          );
          if (finalText.length > 20) {
            void loadDynamicFollowUps(userContent, completedMessages);
          }
          return;
        }

        await streamChat({
          messages: contextMessages,
          mode: activeMode,
          language,
          attachmentText: activeAttachment?.kind === 'file' ? activeAttachment.text : undefined,
          attachmentName: activeAttachment?.name,
          attachmentImageBase64:
            activeAttachment?.kind === 'image' ? activeAttachment.base64 : undefined,
          attachmentImageMime:
            activeAttachment?.kind === 'image' ? activeAttachment.mimeType : undefined,
          signal: controller.signal,
          onDelta: (chunk) => {
            accText += chunk;
            lastStreamTextRef.current = accText;
            upsertConversation(
              {
                ...withPlaceholder,
                messages: [...baseMessages, { ...placeholderAssistant, content: accText }],
                updatedAt: new Date().toISOString(),
              },
              { syncCloud: false }
            );
          },
          onDone: ({ sources }) => {
            const finalText = accText.trim() ? accText : '(No response generated. Please try again.)';
            const completedAssistant: ChatMessage = {
              ...placeholderAssistant,
              content: finalText,
              sources,
            };
            const completedMessages = [...baseMessages, completedAssistant];
            upsertConversation(
              {
                ...withPlaceholder,
                messages: completedMessages,
                updatedAt: new Date().toISOString(),
              },
              {
                syncCloud: true,
                syncMessageIds: [assistantId],
              }
            );
            if (accText.trim().length > 20) {
              void loadDynamicFollowUps(userContent, completedMessages);
            }
          },
        });
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          const partial = accText.trim() || lastStreamTextRef.current.trim();
          if (partial) {
            // Preserve partial streamed content instead of losing it
            upsertConversation(
              {
                ...withPlaceholder,
                messages: [...baseMessages, { ...placeholderAssistant, content: partial }],
                updatedAt: new Date().toISOString(),
              },
              {
                syncCloud: true,
                syncMessageIds: [assistantId],
              }
            );
          } else {
            // Remove empty assistant placeholder if aborted before any token arrived
            upsertConversation(
              {
                ...withPlaceholder,
                messages: baseMessages,
                updatedAt: new Date().toISOString(),
              },
              { syncCloud: false }
            );
          }
          showToast('Generation stopped');
        } else {
          const msg =
            err instanceof Error ? err.message : 'Unable to reach AI service. Please retry.';
          setError(msg);
          setLastFailedPrompt({
            conv,
            userContent,
            baseMessages,
            mode: activeMode,
            attachment: activeAttachment,
          });
          // Preserve full conversation history including the user prompt so Retry is seamless
          upsertConversation(
            {
              ...withPlaceholder,
              messages: baseMessages,
              updatedAt: new Date().toISOString(),
            },
            { syncCloud: false }
          );
        }
      } finally {
        streamingRef.current = false;
        setStreaming(false);
        setGeneratingVisual(false);
        abortRef.current = null;
        lastStreamTextRef.current = '';
      }
    },
    [
      attachment,
      language,
      loadDynamicFollowUps,
      mode,
      setActiveConversationId,
      showToast,
      upsertConversation,
    ]
  );

  const sendPrompt = useCallback(
    async (rawText: string, overrideMode?: AIModeId, forceNewConversation = false) => {
      const text = rawText.trim();
      if (!text || streamingRef.current) return;

      const targetConvBase = !forceNewConversation && activeConv ? activeConv : null;
      if (targetConvBase) {
        const lastUser = [...targetConvBase.messages].reverse().find((m) => m.role === 'user');
        if (isDuplicatePendingSubmission(lastUser, text, Date.now(), 2000)) {
          return;
        }
      }

      const effectiveMode = overrideMode || mode;
      if (overrideMode) setMode(overrideMode);
      setInput('');
      setEditingMsgId(null);

      const now = new Date().toISOString();
      const userMsg: ChatMessage = {
        id: `msg-u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        content: text,
        mode: effectiveMode,
        language,
        ...(attachment ? { attachmentName: attachment.name, attachmentKind: attachment.kind } : {}),
        createdAt: now,
      };

      const targetConv: Conversation = targetConvBase || {
        id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: text.slice(0, 60),
        mode: effectiveMode,
        pinned: false,
        archived: false,
        trashed: false,
        messages: [],
        createdAt: now,
        updatedAt: now,
      };

      const nextMessages = [...targetConv.messages, userMsg];
      await runCompletion(targetConv, text, nextMessages, effectiveMode);
    },
    [activeConv, attachment, language, mode, runCompletion]
  );

  // Handle handoffs from Home / focused task cards / dynamic topic suggestions
  useEffect(() => {
    if (!pendingPrompt) {
      autoSubmittedPromptRef.current = null;
      return;
    }

    const promptToRun = pendingPrompt;
    const modeToRun = pendingMode || undefined;
    const shouldAuto = pendingAutoSubmit;

    setPendingPrompt(null);
    setPendingMode(null);
    setPendingAutoSubmit(false);

    if (modeToRun) setMode(modeToRun);

    if (shouldAuto && autoSubmittedPromptRef.current !== promptToRun) {
      autoSubmittedPromptRef.current = promptToRun;
      void sendPrompt(promptToRun, modeToRun, true);
    } else if (!shouldAuto) {
      setInput(promptToRun);
    }
  }, [
    pendingPrompt,
    pendingMode,
    pendingAutoSubmit,
    setPendingPrompt,
    setPendingMode,
    setPendingAutoSubmit,
    sendPrompt,
  ]);

  const handleNewConversation = () => {
    if (streamingRef.current) {
      stopGeneration();
    }
    setActiveConversationId(null);
    setFollowUps([]);
    setError('');
    setLastFailedPrompt(null);
    setEditingMsgId(null);
    setAttachment(null);
    setMobileHistoryOpen(false);
    textareaRef.current?.focus();
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await sendPrompt(input);
  };

  const handleRegenerate = async (targetAssistantMsgId?: string) => {
    if (!activeConv || streamingRef.current || activeConv.messages.length === 0) return;

    let cutIdx = activeConv.messages.length - 1;
    if (targetAssistantMsgId) {
      const found = activeConv.messages.findIndex((m) => m.id === targetAssistantMsgId);
      if (found >= 0) cutIdx = found;
    }

    // Keep history strictly before the targeted assistant message (or before trailing assistant message)
    const baseSlice =
      activeConv.messages[cutIdx]?.role === 'assistant'
        ? activeConv.messages.slice(0, cutIdx)
        : activeConv.messages.slice(0, cutIdx + 1);
    const removedSlice =
      activeConv.messages[cutIdx]?.role === 'assistant'
        ? activeConv.messages.slice(cutIdx)
        : activeConv.messages.slice(cutIdx + 1);

    const lastUser = baseSlice[baseSlice.length - 1];
    if (!lastUser || lastUser.role !== 'user') return;

    await runCompletion(activeConv, lastUser.content, baseSlice, mode, {
      removedMessageIds: removedSlice.map((m) => m.id),
    });
  };

  const handleSaveEdit = async (msgId: string) => {
    if (!activeConv || !editingText.trim() || streamingRef.current) return;
    const idx = activeConv.messages.findIndex((m) => m.id === msgId);
    if (idx < 0) return;
    const prefix = activeConv.messages.slice(0, idx);
    const removed = activeConv.messages.slice(idx + 1);
    const updatedUser: ChatMessage = {
      ...activeConv.messages[idx],
      content: editingText.trim(),
    };
    setEditingMsgId(null);
    setEditingText('');
    await runCompletion(activeConv, updatedUser.content, [...prefix, updatedUser], mode, {
      removedMessageIds: removed.map((m) => m.id),
    });
  };

  const handleExplainVisual = useCallback(
    async (block: VisualBlock) => {
      if (streamingRef.current) return;
      const prompt = `Explain the previous diagram "${block.title}" step by step, including its main labeled components and how they relate.`;
      await sendPrompt(prompt, mode, false);
    },
    [mode, sendPrompt]
  );

  const handleSimplifyVisual = useCallback(
    async (block: VisualBlock) => {
      if (!activeConv || streamingRef.current) return;
      const now = new Date().toISOString();
      const userMsg: ChatMessage = {
        id: `msg-u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        content: `Simplify the diagram "${block.title}".`,
        mode,
        language,
        createdAt: now,
      };
      await runCompletion(activeConv, userMsg.content, [...activeConv.messages, userMsg], mode, {
        forceVisual: true,
        simplifyVisual: true,
        previousVisual: block,
      });
    },
    [activeConv, language, mode, runCompletion]
  );

  const handleRegenerateVisual = useCallback(
    async (block: VisualBlock) => {
      if (!activeConv || streamingRef.current) return;
      const now = new Date().toISOString();
      const userMsg: ChatMessage = {
        id: `msg-u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        content: `Regenerate the diagram "${block.title}".`,
        mode,
        language,
        createdAt: now,
      };
      await runCompletion(activeConv, userMsg.content, [...activeConv.messages, userMsg], mode, {
        forceVisual: true,
        regenerateVisual: true,
        previousVisual: block,
      });
    },
    [activeConv, language, mode, runCompletion]
  );

  const handleCommitRename = (conv: Conversation) => {
    const nextTitle = renameText.trim();
    setRenamingId(null);
    setRenameText('');
    if (!nextTitle || nextTitle === conv.title) return;
    upsertConversation(
      { ...conv, title: nextTitle.slice(0, 120), updatedAt: new Date().toISOString() },
      { syncCloud: true }
    );
    showToast('Conversation renamed');
  };

  const handleConfirmDelete = () => {
    if (!confirmDelete) return;
    const target = conversations.find((c) => c.id === confirmDelete.id);
    if (confirmDelete.permanent) {
      deleteConversation(confirmDelete.id);
      showToast('Conversation permanently deleted');
    } else if (target) {
      upsertConversation(
        { ...target, trashed: true, updatedAt: new Date().toISOString() },
        { syncCloud: true }
      );
      if (activeConversationId === target.id) {
        setActiveConversationId(null);
        setFollowUps([]);
      }
      showToast('Moved conversation to Trash');
    }
    setConfirmDelete(null);
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      showToast('Clipboard copy blocked.');
    }
  };

  const speechLocale = (lang: string): string => {
    const map: Record<string, string> = {
      English: 'en-US',
      Kannada: 'kn-IN',
      Hindi: 'hi-IN',
      Telugu: 'te-IN',
      Tamil: 'ta-IN',
      Malayalam: 'ml-IN',
      Marathi: 'mr-IN',
      Bengali: 'bn-IN',
      Spanish: 'es-ES',
      French: 'fr-FR',
      German: 'de-DE',
      Japanese: 'ja-JP',
      Arabic: 'ar-SA',
      Portuguese: 'pt-PT',
    };
    return map[lang] || 'en-US';
  };

  const handleSpeak = (text: string, id: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('Read-aloud speech is not supported in this browser.');
      return;
    }
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      setSpeechPaused(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.replace(/[#*`_]/g, ''));
    utter.lang = speechLocale(language);
    utter.rate = speechRate;
    utter.onend = () => {
      setSpeakingId(null);
      setSpeechPaused(false);
    };
    utter.onerror = () => {
      setSpeakingId(null);
      setSpeechPaused(false);
    };
    setSpeakingId(id);
    setSpeechPaused(false);
    window.speechSynthesis.speak(utter);
  };

  const handleTogglePauseSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !speakingId) return;
    if (speechPaused) {
      window.speechSynthesis.resume();
      setSpeechPaused(false);
    } else {
      window.speechSynthesis.pause();
      setSpeechPaused(true);
    }
  };

  const toggleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      showToast('Voice input is unavailable in this browser.');
      return;
    }
    const rec = new SR();
    rec.lang = speechLocale(language);
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript || '';
      if (spoken) setInput((prev) => (prev ? `${prev} ${spoken}` : spoken));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (ALLOWED_IMAGE_TYPES.has(file.type)) {
      if (file.size > MAX_IMAGE_FILE_BYTES) {
        showToast('Please attach images up to 2.4 MB (PNG, JPG, or WebP).');
        e.target.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const commaIdx = dataUrl.indexOf(',');
        if (commaIdx < 0) {
          showToast('Could not read the selected image.');
          return;
        }
        setAttachment({
          name: file.name,
          kind: 'image',
          base64: dataUrl.slice(commaIdx + 1),
          mimeType: file.type as AllowedImageMime,
          previewUrl: dataUrl,
        });
        showToast(`Attached image: ${file.name}`);
      };
      reader.onerror = () => {
        showToast('Could not read the selected image. Please try another file.');
      };
      reader.readAsDataURL(file);
      e.target.value = '';
      return;
    }

    if (file.size > MAX_TEXT_FILE_BYTES) {
      showToast('Attach text files up to 1.5 MB here (or use Document Intelligence for PDFs).');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachment({
        name: file.name,
        kind: 'file',
        text: String(reader.result || '').slice(0, 35000),
      });
      showToast(`Attached ${file.name}`);
    };
    reader.onerror = () => {
      showToast('Could not read the selected file. Please try another text file.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filterTab === 'active' && (c.archived || c.trashed)) return false;
      if (filterTab === 'pinned' && (!c.pinned || c.trashed)) return false;
      if (filterTab === 'archived' && (!c.archived || c.trashed)) return false;
      if (filterTab === 'trashed' && !c.trashed) return false;
      if (!q) return true;
      if (c.title.toLowerCase().includes(q)) return true;
      return c.messages.some((m) => m.content.toLowerCase().includes(q));
    });
  }, [conversations, filterTab, searchQuery]);

  const activeTabCount = useMemo(
    () => conversations.filter((c) => !c.archived && !c.trashed).length,
    [conversations]
  );

  const activeModeObj = AI_MODES.find((m) => m.id === mode) || AI_MODES[1];

  return (
    <div className="flex flex-col lg:flex-row h-full min-h-0 relative">
      {/* Mobile History Toggle Bar */}
      <div className="lg:hidden shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800/80 bg-slate-50/90 dark:bg-[#0B0F1A]">
        <button
          type="button"
          onClick={() => setMobileHistoryOpen((v) => !v)}
          aria-expanded={mobileHistoryOpen}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1424] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
        >
          <MessageSquare className="w-3.5 h-3.5 text-violet-500" />
          <span>Chats ({activeTabCount})</span>
          {mobileHistoryOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={handleNewConversation}
          className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
        >
          <Plus className="w-3.5 h-3.5" />
          New Chat
        </button>
      </div>

      {/* Conversation History Column */}
      <aside
        className={`${
          mobileHistoryOpen ? 'flex max-h-[50dvh]' : 'hidden'
        } lg:flex lg:max-h-none w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800/80 flex-col bg-slate-50/70 dark:bg-[#0B0F1A] min-h-0`}
      >
        <div className="p-3 space-y-2 border-b border-slate-200 dark:border-slate-800/80 shrink-0">
          <button
            type="button"
            onClick={handleNewConversation}
            className="hidden lg:flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Conversation
          </button>
          <input
            type="search"
            aria-label="Search conversations and messages"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search titles & messages..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080B14] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
          />
          <div className="flex gap-1">
            {(['active', 'pinned', 'archived', 'trashed'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterTab(t)}
                className={`flex-1 rounded py-1 text-[11px] font-medium capitalize transition-colors ${
                  filterTab === t
                    ? 'bg-slate-900 dark:bg-slate-700 text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1 min-h-0">
          {filteredConversations.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              {searchQuery.trim() ? 'No matching chats found.' : 'No conversations here.'}
            </p>
          ) : (
            filteredConversations.map((c) => (
              <div
                key={c.id}
                className={`group flex flex-col gap-1 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                  activeConv?.id === c.id
                    ? 'bg-violet-500/15 text-violet-700 dark:text-violet-200'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                }`}
              >
                {renamingId === c.id ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      aria-label="Rename conversation"
                      value={renameText}
                      autoFocus
                      maxLength={120}
                      onChange={(e) => setRenameText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCommitRename(c);
                        } else if (e.key === 'Escape') {
                          setRenamingId(null);
                          setRenameText('');
                        }
                      }}
                      className="flex-1 min-w-0 rounded border border-violet-500 bg-white dark:bg-[#080B14] px-1.5 py-1 text-xs text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Save conversation name"
                      onClick={() => handleCommitRename(c)}
                      className="p-1 rounded text-emerald-500 hover:bg-emerald-500/10"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Cancel rename"
                      onClick={() => {
                        setRenamingId(null);
                        setRenameText('');
                      }}
                      className="p-1 rounded text-slate-400 hover:bg-slate-300/40 dark:hover:bg-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveConversationId(c.id);
                        setFollowUps([]);
                        setError('');
                        setEditingMsgId(null);
                        setMobileHistoryOpen(false);
                      }}
                      className="flex-1 truncate text-left"
                      title={c.title}
                    >
                      {c.title}
                    </button>
                    <div className="flex items-center gap-0.5 opacity-80 shrink-0">
                      <button
                        type="button"
                        aria-label={`Rename ${c.title}`}
                        onClick={() => {
                          setRenamingId(c.id);
                          setRenameText(c.title);
                        }}
                        className="p-1 rounded hover:bg-slate-300/40 dark:hover:bg-slate-700"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={c.pinned ? `Unpin ${c.title}` : `Pin ${c.title}`}
                        onClick={() =>
                          upsertConversation({ ...c, pinned: !c.pinned }, { syncCloud: true })
                        }
                        className={`p-1 rounded hover:bg-slate-300/40 dark:hover:bg-slate-700 ${
                          c.pinned ? 'text-cyan-400' : ''
                        }`}
                      >
                        <Pin className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={c.archived ? `Unarchive ${c.title}` : `Archive ${c.title}`}
                        onClick={() =>
                          upsertConversation({ ...c, archived: !c.archived }, { syncCloud: true })
                        }
                        className="p-1 rounded hover:bg-slate-300/40 dark:hover:bg-slate-700"
                      >
                        <Archive className="w-3 h-3" />
                      </button>
                      {c.trashed ? (
                        <>
                          <button
                            type="button"
                            aria-label={`Restore ${c.title}`}
                            onClick={() =>
                              upsertConversation({ ...c, trashed: false }, { syncCloud: true })
                            }
                            className="p-1 rounded text-emerald-500 hover:bg-emerald-500/10"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Permanently delete ${c.title}`}
                            onClick={() =>
                              setConfirmDelete({ id: c.id, title: c.title, permanent: true })
                            }
                            className="p-1 rounded text-red-500 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Move ${c.title} to trash`}
                          onClick={() =>
                            setConfirmDelete({ id: c.id, title: c.title, permanent: false })
                          }
                          className="p-1 rounded hover:text-red-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Chat Pane */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Mode Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-6 py-2 border-b border-slate-200 dark:border-slate-800/80 shrink-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <label htmlFor="chat-mode" className="sr-only">
              AI Intelligence Mode
            </label>
            <select
              id="chat-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as AIModeId)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1424] px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-white"
            >
              {AI_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <span className="text-xs text-slate-500 dark:text-slate-400 truncate hidden xl:inline">
              {activeModeObj.description}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="chat-rate" className="text-[11px] text-slate-400 hidden sm:inline">
              Speech:
            </label>
            <select
              id="chat-rate"
              value={speechRate}
              onChange={(e) => setSpeechRate(Number(e.target.value))}
              className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1424] px-1.5 py-1 text-[11px] text-slate-700 dark:text-slate-200"
            >
              <option value={0.85}>0.85x</option>
              <option value={1}>1.0x</option>
              <option value={1.25}>1.25x</option>
            </select>
            <label htmlFor="chat-lang" className="sr-only">
              Response Language
            </label>
            <select
              id="chat-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1424] px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-white"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-8 py-5 space-y-6">
          {!activeConv || activeConv.messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-8">
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
                EssayCraft Intelligence
              </h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-md">
                Continue multi-turn conversations in {language}, attach drafts or images for
                targeted feedback, and switch modes for grounded research or Socratic study.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2 max-w-2xl">
                {STARTER_SUGGESTIONS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    disabled={streaming}
                    onClick={() => void sendPrompt(sample, mode, true)}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:border-violet-500/60 hover:bg-violet-500/10 disabled:opacity-50 transition-colors"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            activeConv.messages.map((msg) => (
              <div
                key={msg.id}
                data-message-role={msg.role}
                className={`mx-auto max-w-3xl ${msg.role === 'user' ? 'flex justify-end' : ''}`}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-[88%] rounded-2xl bg-violet-600 text-white px-4 py-3 text-sm leading-relaxed">
                    {msg.attachmentName && (
                      <div className="mb-1.5 inline-flex items-center gap-1.5 rounded bg-white/15 px-2 py-0.5 text-[11px] text-violet-50">
                        {msg.attachmentKind === 'image' ? (
                          <ImageIcon className="w-3 h-3 shrink-0" />
                        ) : (
                          <Paperclip className="w-3 h-3 shrink-0" />
                        )}
                        <span className="truncate max-w-[200px]">{msg.attachmentName}</span>
                      </div>
                    )}
                    {editingMsgId === msg.id ? (
                      <div className="space-y-2 min-w-[240px] sm:min-w-[320px]">
                        <textarea
                          rows={3}
                          aria-label="Edit prompt text"
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setEditingMsgId(null);
                              setEditingText('');
                            }
                          }}
                          className="w-full rounded-lg bg-violet-700/70 p-2 text-sm text-white focus:outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(null);
                              setEditingText('');
                            }}
                            className="text-xs px-2 py-1 rounded bg-white/10"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={!editingText.trim() || streaming}
                            onClick={() => void handleSaveEdit(msg.id)}
                            className="text-xs px-2.5 py-1 rounded bg-white text-violet-700 font-medium disabled:opacity-50"
                          >
                            Save &amp; Resend
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                        <div className="mt-1.5 flex justify-end gap-2 opacity-80">
                          <button
                            type="button"
                            aria-label="Edit message"
                            onClick={() => {
                              setEditingMsgId(msg.id);
                              setEditingText(msg.content);
                            }}
                            className="p-0.5 hover:text-cyan-200"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3 min-w-0">
                    {msg.content ? (
                      <MarkdownRenderer content={msg.content} />
                    ) : (
                      <div className="flex items-center gap-2 text-sm text-slate-400">
                        <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
                        <span>{generatingVisual ? 'Generating visual diagram...' : 'Thinking...'}</span>
                      </div>
                    )}

                    {msg.visuals && msg.visuals.length > 0 && (
                      <div className="space-y-3 pt-1">
                        {msg.visuals.map((v) => (
                          <VisualRenderer
                            key={v.id}
                            block={v}
                            busy={streaming}
                            onExplain={(block) => void handleExplainVisual(block)}
                            onSimplify={(block) => void handleSimplifyVisual(block)}
                            onRegenerate={(block) => void handleRegenerateVisual(block)}
                            onSaveToLibrary={(block) => saveVisual(block, activeConv?.id)}
                            onNotify={showToast}
                          />
                        ))}
                      </div>
                    )}

                    {msg.sources && msg.sources.length > 0 && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1424]/70 p-3">
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
                          Grounded Sources
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {msg.sources.map((src) => {
                            const safe = getSafeHttpUrl(src.url);
                            if (!safe) return null;
                            return (
                              <a
                                key={safe}
                                href={safe}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080B14] px-2.5 py-1 text-xs text-cyan-700 dark:text-cyan-300 hover:border-cyan-500/50"
                              >
                                <span className="truncate max-w-[200px]">{src.title}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {msg.content && (
                      <div className="flex flex-wrap items-center gap-1 text-slate-400">
                        <button
                          type="button"
                          aria-label="Copy response"
                          onClick={() => void handleCopy(msg.content, msg.id)}
                          className="p-1.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label={speakingId === msg.id ? 'Stop reading aloud' : 'Read response aloud'}
                          onClick={() => handleSpeak(msg.content, msg.id)}
                          className="p-1.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                        >
                          {speakingId === msg.id ? (
                            <VolumeX className="w-3.5 h-3.5 text-cyan-400" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {speakingId === msg.id && (
                          <button
                            type="button"
                            aria-label={speechPaused ? 'Resume reading aloud' : 'Pause reading aloud'}
                            onClick={handleTogglePauseSpeech}
                            className="p-1.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 text-cyan-400"
                          >
                            {speechPaused ? (
                              <Play className="w-3.5 h-3.5" />
                            ) : (
                              <Pause className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label="Regenerate response"
                          disabled={streaming}
                          onClick={() => void handleRegenerate(msg.id)}
                          className="p-1.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white disabled:opacity-40"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Helpful response"
                          onClick={() =>
                            upsertConversation(
                              {
                                ...activeConv,
                                messages: activeConv.messages.map((m) =>
                                  m.id === msg.id ? { ...m, feedback: 'up' } : m
                                ),
                              },
                              { syncCloud: true, syncMessageIds: [msg.id] }
                            )
                          }
                          className={`p-1.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 ${
                            msg.feedback === 'up' ? 'text-emerald-500' : ''
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Unhelpful response"
                          onClick={() =>
                            upsertConversation(
                              {
                                ...activeConv,
                                messages: activeConv.messages.map((m) =>
                                  m.id === msg.id ? { ...m, feedback: 'down' } : m
                                ),
                              },
                              { syncCloud: true, syncMessageIds: [msg.id] }
                            )
                          }
                          className={`p-1.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 ${
                            msg.feedback === 'down' ? 'text-amber-500' : ''
                          }`}
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {/* Context-Aware Dynamic Follow-Up Suggestions */}
          {!streaming &&
            (followUpsLoading || followUps.length > 0) &&
            activeConv &&
            activeConv.messages.length > 0 && (
              <div className="mx-auto max-w-3xl pt-2 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span>
                    {followUpsLoading ? 'Generating follow-up questions...' : 'Suggested follow-ups'}
                  </span>
                </div>
                {followUps.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {followUps.map((q, idx) => (
                      <button
                        key={`${idx}-${q}`}
                        type="button"
                        disabled={streaming}
                        onClick={() => void sendPrompt(q, mode, false)}
                        className="rounded-lg border border-cyan-500/30 bg-cyan-500/5 px-3 py-1.5 text-left text-xs text-slate-700 dark:text-slate-200 hover:border-cyan-400 hover:bg-cyan-500/15 disabled:opacity-50 transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

          <div ref={bottomRef} />
        </div>

        {/* Error notice with Retry */}
        {error && (
          <div
            role="alert"
            className="mx-3 sm:mx-8 mb-2 shrink-0 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-red-700 dark:text-red-300"
          >
            <span className="inline-flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </span>
            {lastFailedPrompt && !streaming && (
              <button
                type="button"
                onClick={() =>
                  void runCompletion(
                    lastFailedPrompt.conv,
                    lastFailedPrompt.userContent,
                    lastFailedPrompt.baseMessages,
                    lastFailedPrompt.mode,
                    { attachmentOverride: lastFailedPrompt.attachment }
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500 shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry
              </button>
            )}
          </div>
        )}

        {/* Persistent Composer */}
        <form
          onSubmit={(e) => void handleSend(e)}
          className="shrink-0 border-t border-slate-200 dark:border-slate-800/80 px-3 sm:px-6 py-2.5 bg-white dark:bg-[#080B14]"
        >
          {attachment && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs text-cyan-800 dark:text-cyan-200 max-w-3xl mx-auto">
              <div className="flex items-center gap-2 min-w-0">
                {attachment.kind === 'image' ? (
                  <img
                    src={attachment.previewUrl}
                    alt={attachment.name}
                    className="h-8 w-8 rounded object-cover border border-cyan-500/30 shrink-0"
                  />
                ) : (
                  <Paperclip className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">Attached: {attachment.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                className="ml-2 underline shrink-0"
              >
                Remove
              </button>
            </div>
          )}
          <div className="mx-auto max-w-3xl flex items-end gap-1.5 sm:gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1424] px-2.5 sm:px-3 py-1.5 focus-within:border-violet-500">
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.csv,.json,.png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={handleFileAttach}
            />
            <button
              type="button"
              aria-label="Attach file or image"
              title="Attach text file (.txt, .md, .csv, .json) or image (.png, .jpg, .webp)"
              onClick={() => fileRef.current?.click()}
              className="p-2 text-slate-400 hover:text-slate-900 dark:hover:text-white shrink-0"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label={listening ? 'Stop dictation' : 'Voice dictation'}
              onClick={toggleVoiceInput}
              className={`p-2 shrink-0 ${
                listening ? 'text-red-500' : 'text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder={`Message EssayCraft AI...`}
              className="flex-1 min-w-0 resize-none bg-transparent py-1.5 text-sm leading-5 text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:truncate focus:outline-none max-h-36"
            />
            {streaming ? (
              <button
                type="button"
                aria-label="Stop generation"
                onClick={stopGeneration}
                className="rounded-lg bg-red-600 p-2 text-white hover:bg-red-500 shrink-0"
              >
                <Square className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                aria-label="Send message"
                disabled={!input.trim()}
                className="rounded-lg bg-violet-600 p-2 text-white hover:bg-violet-500 disabled:opacity-40 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Delete Confirmation Dialog */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm conversation deletion"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1424] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {confirmDelete.permanent ? 'Delete permanently?' : 'Move chat to Trash?'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {confirmDelete.permanent
                  ? `“${confirmDelete.title}” and all of its messages will be permanently removed.`
                  : `“${confirmDelete.title}” will be moved to the Trash tab. You can restore it later.`}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500"
              >
                {confirmDelete.permanent ? 'Delete Permanently' : 'Move to Trash'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
