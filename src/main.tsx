import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

function renderBootRecoveryScreen(reason: string) {
  const root = document.getElementById('root');
  if (!root) return;
  const safeMsg = String(reason || 'Unexpected startup failure.').slice(0, 260);
  root.replaceChildren();

  const wrapper = document.createElement('div');
  wrapper.className =
    'min-h-screen flex items-center justify-center bg-[#080B14] text-slate-100 p-6 font-sans';

  const card = document.createElement('div');
  card.className =
    'max-w-md w-full rounded-2xl border border-slate-800 bg-[#0E1424] p-7 text-center shadow-2xl';

  const title = document.createElement('h1');
  title.className = 'text-xl font-semibold text-white';
  title.textContent = 'EssayCraft AI Startup Recovery';

  const desc = document.createElement('p');
  desc.className = 'mt-2 text-sm text-slate-400 break-words';
  desc.textContent = safeMsg;

  const actions = document.createElement('div');
  actions.className = 'mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5';

  const reloadBtn = document.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.className =
    'w-full sm:w-auto rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500';
  reloadBtn.textContent = 'Reload Application';
  reloadBtn.addEventListener('click', () => window.location.reload());

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className =
    'w-full sm:w-auto rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800';
  resetBtn.textContent = 'Reset Cache & Reload';
  resetBtn.addEventListener('click', async () => {
    try {
      localStorage.removeItem('essaycraft_workspace_v1');
      localStorage.removeItem('essaycraft_in_workspace');
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
      }
      if ('caches' in window) {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n).catch(() => false)));
      }
    } catch {
      // Ignore storage errors
    }
    window.location.href = '/';
  });

  actions.append(reloadBtn, resetBtn);
  card.append(title, desc, actions);
  wrapper.appendChild(card);
  root.appendChild(wrapper);
}

async function clearServiceWorkersAndCaches() {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    }
  } catch {
    // Ignore SW cleanup errors
  }
  try {
    if ('caches' in window) {
      const names = await caches.keys();
      await Promise.all(names.map((n) => caches.delete(n).catch(() => false)));
    }
  } catch {
    // Ignore cache cleanup errors
  }
}

// In development mode, ensure no stale Service Worker from a previous production build hijacks requests
if (!import.meta.env.PROD && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  void clearServiceWorkersAndCaches();
}

// Recover cleanly when a lazy-loaded Vite chunk is invalidated after a fresh deployment
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    const lastReload = Number(sessionStorage.getItem('ec_preload_reload_at') || '0');
    if (Date.now() - lastReload > 15_000) {
      sessionStorage.setItem('ec_preload_reload_at', String(Date.now()));
      void clearServiceWorkersAndCaches().finally(() => window.location.reload());
    }
  } catch {
    window.location.reload();
  }
});

let mounted = false;

function isRootEmpty(): boolean {
  const root = document.getElementById('root');
  return !root || root.childElementCount === 0;
}

window.addEventListener('error', (event) => {
  if ((!mounted || isRootEmpty()) && event.message) {
    renderBootRecoveryScreen(event.message || 'A startup script error prevented rendering.');
  }
});

window.addEventListener('unhandledrejection', (event) => {
  if (!mounted || isRootEmpty()) {
    const msg =
      event.reason instanceof Error
        ? event.reason.message
        : String(event.reason || 'Unexpected initialization promise rejection.');
    renderBootRecoveryScreen(msg);
  }
});

try {
  const rootEl = document.getElementById('root');
  if (!rootEl) {
    throw new Error('Root mount container (#root) is missing.');
  }
  createRoot(rootEl).render(<App />);
  mounted = true;
  try {
    sessionStorage.removeItem('ec_boot_autorecover_v1');
    const url = new URL(window.location.href);
    if (url.searchParams.has('_ec_r')) {
      url.searchParams.delete('_ec_r');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // Ignore URL cleanup errors
  }
} catch (err) {
  renderBootRecoveryScreen(err instanceof Error ? err.message : 'Unable to initialize application.');
}
