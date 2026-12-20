import React, { Suspense, lazy, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderOpen,
  GitBranch,
  GraduationCap,
  Home,
  Lightbulb,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRight,
  Pin,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useWorkspace } from '../contexts/WorkspaceContext';
import type { VerificationStatus, WorkspaceModule } from '../types/essaycraft';
import { getSafeHttpUrl } from '../utils/safeUrl';
import { EssayCraftLogo } from './BrandVisuals';
import { ErrorBoundary } from './ErrorBoundary';
import { PWAInstallButton } from './PWAInstallButton';
import { HomeModule } from './modules/HomeModule';

const AIAssistantModule = lazy(() =>
  import('./modules/AIAssistantModule').then((m) => ({ default: m.AIAssistantModule }))
);
const OutlineStudioModule = lazy(() =>
  import('./modules/OutlineStudioModule').then((m) => ({ default: m.OutlineStudioModule }))
);
const ResearchModule = lazy(() =>
  import('./modules/ResearchModule').then((m) => ({ default: m.ResearchModule }))
);
const TruthEngineModule = lazy(() =>
  import('./modules/TruthEngineModule').then((m) => ({ default: m.TruthEngineModule }))
);
const KnowledgeCanvasModule = lazy(() =>
  import('./modules/KnowledgeCanvasModule').then((m) => ({ default: m.KnowledgeCanvasModule }))
);
const WritingStudioModule = lazy(() =>
  import('./modules/WritingStudioModule').then((m) => ({ default: m.WritingStudioModule }))
);
const IdeaLabModule = lazy(() =>
  import('./modules/IdeaLabModule').then((m) => ({ default: m.IdeaLabModule }))
);
const AIProfessorModule = lazy(() =>
  import('./modules/AIProfessorModule').then((m) => ({ default: m.AIProfessorModule }))
);
const DocumentIntelligenceModule = lazy(() =>
  import('./modules/DocumentIntelligenceModule').then((m) => ({
    default: m.DocumentIntelligenceModule,
  }))
);
const WritingAnalyticsModule = lazy(() =>
  import('./modules/WritingAnalyticsModule').then((m) => ({ default: m.WritingAnalyticsModule }))
);
const LibraryModule = lazy(() =>
  import('./modules/LibraryModule').then((m) => ({ default: m.LibraryModule }))
);
const SettingsModule = lazy(() =>
  import('./modules/SettingsModule').then((m) => ({ default: m.SettingsModule }))
);
const AdminModule = lazy(() =>
  import('./modules/AdminModule').then((m) => ({ default: m.AdminModule }))
);

const ModuleLoadingFallback: React.FC = () => (
  <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-500 dark:text-slate-400">
    <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
    <span className="text-xs font-medium">Loading workspace module...</span>
  </div>
);

interface NavItem {
  id: WorkspaceModule;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Workspace',
    items: [
      { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
      { id: 'assistant', label: 'AI Assistant', shortLabel: 'Chat', icon: MessageSquare },
      { id: 'outline', label: 'Outline Studio', shortLabel: 'Outline', icon: FileText },
      { id: 'writing', label: 'Writing Studio', shortLabel: 'Write', icon: BookOpen },
    ],
  },
  {
    title: 'Research & Logic',
    items: [
      { id: 'research', label: 'Deep Research', shortLabel: 'Research', icon: Search },
      { id: 'truth', label: 'Truth Engine', shortLabel: 'Verify', icon: ShieldCheck },
      { id: 'canvas', label: 'Knowledge Canvas', shortLabel: 'Canvas', icon: GitBranch },
      { id: 'ideas', label: 'Idea Lab', shortLabel: 'Ideas', icon: Lightbulb },
    ],
  },
  {
    title: 'Study & Files',
    items: [
      { id: 'professor', label: 'AI Professor', shortLabel: 'Study', icon: GraduationCap },
      { id: 'documents', label: 'Document Intelligence', shortLabel: 'Docs', icon: Upload },
      { id: 'analytics', label: 'Writing Analytics', shortLabel: 'Analyze', icon: BarChart3 },
      { id: 'library', label: 'My Library', shortLabel: 'Library', icon: FolderOpen },
    ],
  },
];

const MOBILE_BOTTOM_TABS: NavItem[] = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'assistant', label: 'AI Assistant', shortLabel: 'Chat', icon: MessageSquare },
  { id: 'outline', label: 'Outline Studio', shortLabel: 'Outline', icon: FileText },
  { id: 'writing', label: 'Writing Studio', shortLabel: 'Write', icon: BookOpen },
  { id: 'library', label: 'My Library', shortLabel: 'Library', icon: FolderOpen },
];

const MODULE_META: Record<WorkspaceModule, { title: string; subtitle: string }> = {
  home: { title: 'Workspace Home', subtitle: 'Your academic hub' },
  assistant: { title: 'AI Assistant', subtitle: 'Context-aware multi-mode chat' },
  outline: { title: 'Outline Studio', subtitle: 'Exact-word essay structuring' },
  research: { title: 'Deep Research', subtitle: 'Source-grounded investigation' },
  truth: { title: 'Truth Engine', subtitle: 'Evidence-based claim checks' },
  canvas: { title: 'Knowledge Canvas', subtitle: 'Interactive argument graph' },
  writing: { title: 'Writing Studio', subtitle: 'Rich editor with live targets' },
  ideas: { title: 'Idea Lab', subtitle: 'Angles, theses & counterpoints' },
  professor: { title: 'AI Professor', subtitle: 'Step-by-step study & quizzes' },
  documents: { title: 'Document Intelligence', subtitle: 'Upload & analyze files' },
  analytics: { title: 'Writing Analytics', subtitle: 'Educational revision feedback' },
  library: { title: 'My Library', subtitle: 'Outlines, drafts & trash' },
  settings: { title: 'Settings & Profile', subtitle: 'Account, theme & privacy' },
  admin: { title: 'Admin Dashboard', subtitle: 'Role-gated system metrics' },
};

function stripHtmlText(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function verificationTone(status: VerificationStatus): string {
  switch (status) {
    case 'Supported by evidence':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'Partially supported':
      return 'text-amber-600 dark:text-amber-400';
    case 'Contradicted':
      return 'text-red-600 dark:text-red-400';
    case 'Insufficient evidence':
      return 'text-slate-600 dark:text-slate-300';
    default:
      return 'text-cyan-600 dark:text-cyan-400';
  }
}

interface WorkspaceShellProps {
  onOpenAuth: (mode?: 'login' | 'register' | 'forgot') => void;
  onGoLanding: () => void;
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  onOpenAuth,
  onGoLanding,
}) => {
  const { user, profile, isAdmin, logout } = useAuth();
  const {
    activeModule,
    setActiveModule,
    theme,
    setTheme,
    conversations,
    activeConversationId,
    setActiveConversationId,
    outlines,
    activeOutlineId,
    setActiveOutlineId,
    documents,
    activeDocumentId,
    setActiveDocumentId,
    createDocumentFromOutline,
    researchReports,
    verifications,
    rightPanelTab,
    setRightPanelTab,
    setCommandOpen,
    showToast,
  } = useWorkspace();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [rightPanelWidth, setRightPanelWidth] = useState(332);
  const resizingRef = useRef(false);

  const recentConversations = useMemo(() => {
    return [...conversations]
      .filter((c) => !c.trashed && !c.archived)
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
      })
      .slice(0, 5);
  }, [conversations]);

  const activeOutline = useMemo(() => {
    if (activeOutlineId) {
      const found = outlines.find((o) => o.id === activeOutlineId);
      if (found) return found;
    }
    return outlines[0] || null;
  }, [outlines, activeOutlineId]);

  const activeDocument = useMemo(() => {
    const liveDocs = documents.filter((d) => !d.trashed);
    if (activeDocumentId) {
      const found = liveDocs.find((d) => d.id === activeDocumentId);
      if (found) return found;
    }
    return liveDocs[0] || null;
  }, [documents, activeDocumentId]);

  const latestReport = researchReports[0] || null;
  const recentClaims = verifications.slice(0, 6);

  const outlineSum = activeOutline
    ? (activeOutline.sections || []).reduce((acc, s) => acc + (Number(s.allocatedWords) || 0), 0)
    : 0;

  const fontSizeClass =
    profile?.fontSizeScale === 'xlarge'
      ? 'text-[17px]'
      : profile?.fontSizeScale === 'large'
        ? 'text-[15.5px]'
        : '';

  const cycleTheme = () => {
    const next = theme === 'dark' ? 'light' : theme === 'light' ? 'system' : 'dark';
    setTheme(next);
    showToast(`Theme set to ${next}`);
  };

  const handleNewSession = () => {
    setActiveConversationId(null);
    setActiveModule('assistant');
    setMobileMenuOpen(false);
  };

  const navigateModule = (mod: WorkspaceModule) => {
    setActiveModule(mod);
    setMobileMenuOpen(false);
  };

  const startResize = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    resizingRef.current = true;
    const startX = e.clientX;
    const startWidth = rightPanelWidth;

    const onMove = (ev: MouseEvent) => {
      if (!resizingRef.current) return;
      const delta = startX - ev.clientX;
      setRightPanelWidth(Math.min(500, Math.max(270, startWidth + delta)));
    };

    const onUp = () => {
      resizingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const renderModule = () => {
    const view = (() => {
      switch (activeModule) {
        case 'home':
          return <HomeModule />;
        case 'assistant':
          return <AIAssistantModule />;
        case 'outline':
          return <OutlineStudioModule />;
        case 'research':
          return <ResearchModule />;
        case 'truth':
          return <TruthEngineModule />;
        case 'canvas':
          return <KnowledgeCanvasModule />;
        case 'writing':
          return <WritingStudioModule />;
        case 'ideas':
          return <IdeaLabModule />;
        case 'professor':
          return <AIProfessorModule />;
        case 'documents':
          return <DocumentIntelligenceModule />;
        case 'analytics':
          return <WritingAnalyticsModule />;
        case 'library':
          return <LibraryModule />;
        case 'settings':
          return <SettingsModule onOpenAuth={() => onOpenAuth('login')} />;
        case 'admin':
          return <AdminModule />;
        default:
          return <HomeModule />;
      }
    })();

    return (
      <ErrorBoundary compact resetKey={activeModule} onReset={() => setActiveModule('home')}>
        <Suspense fallback={<ModuleLoadingFallback />}>{view}</Suspense>
      </ErrorBoundary>
    );
  };

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-[#0A0F1D] border-r border-slate-200 dark:border-slate-800/80">
      {/* Brand header */}
      <div
        className={`flex h-14 items-center border-b border-slate-200 dark:border-slate-800/80 px-3 ${
          collapsed ? 'justify-center' : 'justify-between gap-2'
        }`}
      >
        <button
          type="button"
          onClick={() => navigateModule('home')}
          className="inline-flex items-center gap-2.5 text-left min-w-0"
          title="EssayCraft AI Workspace"
        >
          <EssayCraftLogo size={26} />
          {!collapsed && (
            <span className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white truncate">
              EssayCraft AI
            </span>
          )}
        </button>

        {!collapsed && (
          <button
            type="button"
            onClick={onGoLanding}
            title="View public homepage"
            className="hidden lg:inline-flex text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-violet-600 dark:hover:text-violet-300 px-1.5 py-1 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors shrink-0"
          >
            Site
          </button>
        )}

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary New Session CTA */}
      <div className="p-3 pb-2">
        <button
          type="button"
          onClick={handleNewSession}
          title="New AI Session"
          className={`flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 text-white hover:bg-violet-500 transition-colors text-xs font-medium shadow-sm ${
            collapsed ? 'h-9 px-0' : 'px-3 py-2'
          }`}
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          {!collapsed && <span>New Session</span>}
        </button>
      </div>

      {/* Navigation groups */}
      <nav
        aria-label="Workspace modules"
        className="flex-1 overflow-y-auto px-2.5 py-2 space-y-5"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            {!collapsed && (
              <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {group.title}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateModule(item.id)}
                    title={collapsed ? item.label : undefined}
                    aria-current={active ? 'page' : undefined}
                    className={`flex w-full items-center rounded-lg text-xs sm:text-[13px] font-medium transition-colors ${
                      collapsed ? 'justify-center px-0 py-2' : 'gap-2.5 px-2.5 py-1.5'
                    } ${
                      active
                        ? 'bg-violet-500/12 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-violet-600 dark:text-cyan-400' : 'text-slate-400 dark:text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {/* Recent Conversations */}
        {!collapsed && recentConversations.length > 0 && (
          <div>
            <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Recent Chats
            </p>
            <div className="space-y-0.5">
              {recentConversations.map((conv) => {
                const selected = activeModule === 'assistant' && activeConversationId === conv.id;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setActiveConversationId(conv.id);
                      navigateModule('assistant');
                    }}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                      selected
                        ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {conv.pinned ? (
                      <Pin className="w-3 h-3 text-violet-500 shrink-0" />
                    ) : (
                      <MessageSquare className="w-3 h-3 shrink-0 opacity-70" />
                    )}
                    <span className="truncate">{conv.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Bottom utilities */}
      <div className="border-t border-slate-200 dark:border-slate-800/80 p-2.5 space-y-1">
        <button
          type="button"
          onClick={() => navigateModule('settings')}
          title={collapsed ? 'Settings' : undefined}
          className={`flex w-full items-center rounded-lg text-xs sm:text-[13px] font-medium transition-colors ${
            collapsed ? 'justify-center py-2' : 'gap-2.5 px-2.5 py-1.5'
          } ${
            activeModule === 'settings'
              ? 'bg-violet-500/12 text-violet-700 dark:text-violet-300'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70'
          }`}
        >
          <Settings className="w-4 h-4 text-slate-400 shrink-0" />
          {!collapsed && <span>Settings</span>}
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => navigateModule('admin')}
            title={collapsed ? 'Admin Dashboard' : undefined}
            className={`flex w-full items-center rounded-lg text-xs sm:text-[13px] font-medium transition-colors ${
              collapsed ? 'justify-center py-2' : 'gap-2.5 px-2.5 py-1.5'
            } ${
              activeModule === 'admin'
                ? 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70'
            }`}
          >
            <Shield className="w-4 h-4 text-cyan-500 shrink-0" />
            {!collapsed && <span>Admin</span>}
          </button>
        )}

        <button
          type="button"
          onClick={cycleTheme}
          title={`Switch theme (current: ${theme})`}
          aria-label={`Switch theme, current mode is ${theme}`}
          className={`flex w-full items-center rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition-colors ${
            collapsed ? 'justify-center py-2' : 'justify-between px-2.5 py-1.5'
          }`}
        >
          <span className="inline-flex items-center gap-2.5">
            {theme === 'dark' ? (
              <Moon className="w-4 h-4 text-violet-400 shrink-0" />
            ) : theme === 'light' ? (
              <Sun className="w-4 h-4 text-amber-500 shrink-0" />
            ) : (
              <Monitor className="w-4 h-4 text-cyan-400 shrink-0" />
            )}
            {!collapsed && <span className="capitalize">{theme} theme</span>}
          </span>
        </button>

        {/* User profile / Auth row */}
        {user ? (
          <div
            className={`mt-1 flex items-center rounded-lg bg-slate-100 dark:bg-slate-900/70 p-2 ${
              collapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            <button
              type="button"
              onClick={() => navigateModule('settings')}
              className="flex items-center gap-2 min-w-0 text-left"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-full object-cover shrink-0 border border-slate-300 dark:border-slate-700"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-600 text-[11px] font-semibold text-white shrink-0">
                  {(profile?.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              {!collapsed && (
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-medium text-slate-900 dark:text-white truncate">
                      {profile?.displayName || user.displayName || 'Account'}
                    </span>
                    {user.emailVerified && (
                      <CheckCircle2
                        className="w-3 h-3 text-emerald-500 shrink-0"
                        aria-label="Email verified"
                      />
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {user.email}
                  </p>
                </div>
              )}
            </button>
            {!collapsed && (
              <button
                type="button"
                onClick={() => {
                  void logout().then(() => showToast('Signed out safely'));
                }}
                aria-label="Sign out"
                title="Sign out"
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-red-500 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className={`mt-1 flex w-full items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors ${
              collapsed ? 'py-2' : 'py-2 px-2.5'
            }`}
          >
            {collapsed ? 'In' : 'Sign In / Sync'}
          </button>
        )}
      </div>
    </div>
  );

  const meta = MODULE_META[activeModule];

  return (
    <div
      className={`flex h-[100dvh] w-full overflow-hidden bg-[#F8FAFC] text-[#0F172A] dark:bg-[#080B14] dark:text-[#F8FAFC] ${fontSizeClass} ${
        profile?.reduceMotion ? 'reduce-motion' : ''
      }`}
    >
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[68px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Center Column */}
      <div className="flex flex-1 min-w-0 flex-col h-full">
        {/* Workspace Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800/80 bg-white/85 dark:bg-[#080B14]/85 backdrop-blur-md px-3 sm:px-5 pt-safe">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex rounded-lg p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white shrink-0"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>

            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-base font-semibold tracking-tight text-slate-900 dark:text-white truncate">
                {meta.title}
              </h1>
              <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate leading-none mt-0.5">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0E1424] px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:border-violet-500/60 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              aria-label="Search workspace and open command palette"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden md:inline-block rounded bg-slate-200/70 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                Ctrl K
              </kbd>
            </button>

            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>

            <button
              type="button"
              onClick={() => setRightPanelOpen((v) => !v)}
              aria-label={rightPanelOpen ? 'Hide live canvas panel' : 'Show live canvas panel'}
              title={rightPanelOpen ? 'Hide live canvas panel' : 'Show live canvas panel'}
              className={`hidden xl:inline-flex items-center justify-center rounded-lg p-1.5 border transition-colors ${
                rightPanelOpen
                  ? 'border-violet-500/40 bg-violet-500/10 text-violet-600 dark:text-violet-300'
                  : 'border-slate-200 dark:border-slate-700/80 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <PanelRight className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Central Module Viewport */}
        <main
          className={
            activeModule === 'assistant'
              ? 'flex-1 min-h-0 overflow-hidden pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0'
              : 'flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 pb-24 lg:pb-6'
          }
        >
          {activeModule === 'assistant' ? (
            renderModule()
          ) : (
            <div className="mx-auto max-w-6xl">{renderModule()}</div>
          )}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Quick mobile navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0A0F1D]/95 backdrop-blur-lg pb-safe"
        >
          <div className="grid grid-cols-5">
            {MOBILE_BOTTOM_TABS.map((item) => {
              const Icon = item.icon;
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateModule(item.id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium transition-colors ${
                    active
                      ? 'text-violet-600 dark:text-cyan-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Resizable Right Live Canvas Panel (Desktop XL+) */}
      {rightPanelOpen && (
        <aside
          className="hidden xl:flex shrink-0 border-l border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0A0F1D] relative flex-col h-full"
          style={{ width: `${rightPanelWidth}px` }}
          aria-label="Live canvas panel"
        >
          {/* Resize drag handle */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize live canvas panel"
            onMouseDown={startResize}
            className="absolute left-0 inset-y-0 w-1 cursor-col-resize hover:bg-violet-500/50 transition-colors"
          />

          <div className="flex h-14 items-center justify-between px-3 border-b border-slate-200 dark:border-slate-800/80 shrink-0">
            <div className="flex items-center gap-1">
              {(
                [
                  ['outline', 'Outline'],
                  ['editor', 'Editor'],
                  ['sources', 'Sources'],
                  ['verify', 'Verify'],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setRightPanelTab(tab)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    rightPanelTab === tab
                      ? 'bg-violet-500/12 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setRightPanelOpen(false)}
              aria-label="Collapse live canvas"
              className="p-1 rounded text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {rightPanelTab === 'outline' && (
              <>
                {activeOutline ? (
                  <>
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        Active Blueprint
                      </p>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                        {activeOutline.suggestedTitle || activeOutline.topic}
                      </h3>
                      <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>{activeOutline.essayType}</span>
                        <span className="font-mono tabular-nums text-cyan-600 dark:text-cyan-400">
                          {outlineSum} / {activeOutline.wordLimit}w
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {activeOutline.sections.map((sec) => {
                        const pct = Math.min(
                          100,
                          Math.max(4, Math.round((sec.allocatedWords / Math.max(1, activeOutline.wordLimit)) * 100))
                        );
                        return (
                          <div
                            key={sec.id}
                            className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                                {sec.heading}
                              </span>
                              <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                                {sec.allocatedWords}w
                              </span>
                            </div>
                            <div className="mt-1.5 h-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => createDocumentFromOutline(activeOutline)}
                      className="w-full rounded-lg bg-violet-600 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors"
                    >
                      Open in Writing Studio
                    </button>

                    {outlines.length > 1 && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                        <p className="text-[11px] text-slate-400 mb-1.5">Switch outline</p>
                        <div className="space-y-1">
                          {outlines.slice(0, 4).map((o) => (
                            <button
                              key={o.id}
                              type="button"
                              onClick={() => setActiveOutlineId(o.id)}
                              className={`block w-full text-left text-xs truncate rounded px-2 py-1 ${
                                o.id === activeOutline.id
                                  ? 'bg-violet-500/10 text-violet-600 dark:text-violet-300'
                                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                              }`}
                            >
                              {o.suggestedTitle || o.topic}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-10 text-center space-y-3">
                    <FileText className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Generate an outline in Outline Studio to track exact section word budgets here.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigateModule('outline')}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Go to Outline Studio
                    </button>
                  </div>
                )}
              </>
            )}

            {rightPanelTab === 'editor' && (
              <>
                {activeDocument ? (
                  <>
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        Active Draft
                      </p>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                        {activeDocument.title}
                      </h3>
                      <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>{activeDocument.citationStyle} style</span>
                        <span className="font-mono tabular-nums text-cyan-600 dark:text-cyan-400">
                          {activeDocument.wordCount} / {activeDocument.targetWords}w
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                (activeDocument.wordCount / Math.max(1, activeDocument.targetWords)) * 100
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080B14] p-3">
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-6">
                        {stripHtmlText(activeDocument.contentHtml) || 'No text written yet.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveDocumentId(activeDocument.id);
                        navigateModule('writing');
                      }}
                      className="w-full rounded-lg bg-violet-600 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors"
                    >
                      Continue Editing
                    </button>
                  </>
                ) : (
                  <div className="py-10 text-center space-y-3">
                    <BookOpen className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Open or create a draft in Writing Studio to monitor progress and preview text.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigateModule('writing')}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Open Writing Studio
                    </button>
                  </div>
                )}
              </>
            )}

            {rightPanelTab === 'sources' && (
              <>
                {latestReport && latestReport.sources.length > 0 ? (
                  <>
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        Latest Research Sources
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-800 dark:text-slate-200 line-clamp-2">
                        {latestReport.query}
                      </p>
                    </div>
                    <div className="space-y-2.5">
                      {latestReport.sources.map((src, idx) => {
                        const safe = getSafeHttpUrl(src.url);
                        if (!safe) return null;
                        return (
                          <a
                            key={`${safe}-${idx}`}
                            href={safe}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 hover:border-cyan-500/50 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-medium text-slate-800 dark:text-slate-100 leading-snug line-clamp-2">
                                {src.title || safe}
                              </span>
                              <ExternalLink className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                            </div>
                            {src.publishedDate && (
                              <p className="mt-1 text-[10px] text-slate-400">{src.publishedDate}</p>
                            )}
                          </a>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="py-10 text-center space-y-3">
                    <Search className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Grounded links from Deep Research will appear here with direct references.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigateModule('research')}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Run Research
                    </button>
                  </div>
                )}
              </>
            )}

            {rightPanelTab === 'verify' && (
              <>
                {recentClaims.length > 0 ? (
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Recent Verification Checks
                    </p>
                    {recentClaims.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 space-y-1"
                      >
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-100 line-clamp-2">
                          {c.claim}
                        </p>
                        <p className={`text-[11px] font-medium ${verificationTone(c.status)}`}>
                          {c.status}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-10 text-center space-y-3">
                    <ShieldCheck className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Check factual claims in Truth Engine to review evidence statuses side-by-side.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigateModule('truth')}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Open Truth Engine
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </aside>
      )}
    </div>
  );
};
