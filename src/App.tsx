/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { WorkspaceProvider, useWorkspace } from './contexts/WorkspaceContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { WorkspaceShell } from './components/WorkspaceShell';
import { OfflineBanner } from './components/PWAInstallButton';

const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const InfoModal = lazy(() =>
  import('./components/InfoModal').then((m) => ({ default: m.InfoModal }))
);
const CommandPalette = lazy(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);

const WORKSPACE_OPEN_KEY = 'essaycraft_in_workspace';

function shouldAutostartWorkspace(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return true;
    return localStorage.getItem(WORKSPACE_OPEN_KEY) === '1';
  } catch {
    return false;
  }
}

const AppContent: React.FC = () => {
  const { toast, commandOpen } = useWorkspace();
  const { redirectSignedIn, authError } = useAuth();
  const [inWorkspace, setInWorkspaceState] = useState<boolean>(() => shouldAutostartWorkspace());
  const setInWorkspace = (open: boolean) => {
    setInWorkspaceState(open);
    try {
      if (open) localStorage.setItem(WORKSPACE_OPEN_KEY, '1');
      else localStorage.removeItem(WORKSPACE_OPEN_KEY);
    } catch {
      // Ignore storage errors
    }
  };
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'forgot' | null>(null);
  const [infoTab, setInfoTab] = useState<'about' | 'privacy' | 'terms' | 'contact' | null>(null);

  useEffect(() => {
    if (redirectSignedIn) {
      setAuthModalMode(null);
      setInWorkspace(true);
    }
  }, [redirectSignedIn]);

  useEffect(() => {
    if (authError) {
      setAuthModalMode('login');
    }
  }, [authError]);

  return (
    <>
      {inWorkspace ? (
        <WorkspaceShell
          onOpenAuth={(mode = 'login') => setAuthModalMode(mode)}
          onGoLanding={() => setInWorkspace(false)}
        />
      ) : (
        <LandingPage
          onGetStarted={() => setInWorkspace(true)}
          onSignIn={() => setAuthModalMode('login')}
          onOpenInfo={(tab) => setInfoTab(tab)}
        />
      )}

      {commandOpen && (
        <Suspense fallback={null}>
          <CommandPalette />
        </Suspense>
      )}
      <OfflineBanner />

      {authModalMode && (
        <Suspense fallback={null}>
          <AuthModal
            initialMode={authModalMode}
            onClose={() => setAuthModalMode(null)}
            onSuccess={() => {
              setAuthModalMode(null);
              setInWorkspace(true);
            }}
          />
        </Suspense>
      )}

      {infoTab && (
        <Suspense fallback={null}>
          <InfoModal initialTab={infoTab} onClose={() => setInfoTab(null)} />
        </Suspense>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 lg:bottom-5 right-5 z-50 rounded-lg border border-slate-700 bg-[#0E1424]/95 px-4 py-2.5 text-xs font-medium text-white shadow-xl backdrop-blur-md"
        >
          {toast}
        </div>
      )}
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <WorkspaceProvider>
          <AppContent />
        </WorkspaceProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
