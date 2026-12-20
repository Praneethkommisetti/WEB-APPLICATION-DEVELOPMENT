import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  LogOut,
  MailCheck,
  Monitor,
  Moon,
  Sun,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import {
  ACADEMIC_LEVELS,
  CITATION_STYLES,
  SUPPORTED_LANGUAGES,
  type AcademicLevel,
  type CitationStyle,
  type SupportedLanguage,
  type ThemeMode,
} from '../../types/essaycraft';
import { downloadTextFile } from '../../utils/exporters';
import { PWAInstallButton } from '../PWAInstallButton';

export const SettingsModule: React.FC<{ onOpenAuth: () => void }> = ({ onOpenAuth }) => {
  const {
    user,
    profile,
    resendVerification,
    refreshUser,
    updateUserDisplayName,
    updateUserPassword,
    updatePreferences,
    deleteAccount,
    logout,
  } = useAuth();
  const { theme, setTheme, language, setLanguage, exportAllPersonalData, showToast } = useWorkspace();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [confirmDeleteText, setConfirmDeleteText] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await updateUserDisplayName(displayName);
      setNotice('Display name updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update name.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await updateUserPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setNotice('Password changed successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change password.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (confirmDeleteText !== 'DELETE') {
      setError('Type DELETE to confirm permanent account deletion.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await deleteAccount(deletePassword || undefined);
      showToast('Account deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-8 py-6 sm:py-8 space-y-7">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
          Settings &amp; Account
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage your profile, security, theme, accessibility, language, and personal data.
        </p>
      </div>

      {notice && (
        <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </p>
      )}

      {/* Account & Profile */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={profile?.displayName || 'Profile avatar'}
                referrerPolicy="no-referrer"
                className="h-12 w-12 rounded-full object-cover border border-slate-700"
              />
            ) : (
              <div className="h-12 w-12 rounded-full bg-violet-600/20 text-violet-400 flex items-center justify-center font-semibold text-lg">
                {(profile?.displayName || 'S').charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {user ? profile?.displayName : 'Local Guest Session'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user ? user.email : 'Sign in to enable cloud synchronization across devices'}
              </p>
              {user && (
                <p className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium ${user.emailVerified ? 'text-emerald-500' : 'text-amber-500'}`}>
                  {user.emailVerified ? <CheckCircle2 className="w-3 h-3" /> : <MailCheck className="w-3 h-3" />}
                  {user.emailVerified ? 'Email verified by Firebase' : 'Email not yet verified'}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton compact />
            {user ? (
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="rounded-lg bg-violet-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
              >
                Sign In / Register
              </button>
            )}
          </div>
        </div>

        {user && !user.emailVerified && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() =>
                void resendVerification()
                  .then(() => setNotice('Verification email sent.'))
                  .catch((e) => setError(e instanceof Error ? e.message : 'Failed to send.'))
              }
              className="rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs text-amber-600 dark:text-amber-300 hover:bg-amber-500/10"
            >
              Resend verification email
            </button>
            <button
              type="button"
              onClick={() => void refreshUser().then(() => showToast('Checked verification status'))}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300"
            >
              I verified — refresh status
            </button>
          </div>
        )}

        {user && (
          <form onSubmit={(e) => void handleSaveName(e)} className="flex flex-col sm:flex-row gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <input
              type="text"
              aria-label="Display name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-60"
            >
              Save Display Name
            </button>
          </form>
        )}
      </section>

      {/* Appearance & Accessibility */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6 space-y-5">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Appearance &amp; Accessibility</h2>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['dark', 'Dark', Moon],
              ['light', 'Light', Sun],
              ['system', 'System', Monitor],
            ] as Array<[ThemeMode, string, React.ComponentType<{ className?: string }>]>
          ).map(([val, label, Icon]) => (
            <button
              key={val}
              type="button"
              onClick={() => setTheme(val)}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-medium transition-colors ${
                theme === val
                  ? 'border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-200'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="pref-lang" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Preferred AI Language
            </label>
            <select
              id="pref-lang"
              value={language}
              onChange={(e) => {
                const l = e.target.value as SupportedLanguage;
                setLanguage(l);
                void updatePreferences({ preferredLanguage: l });
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm"
            >
              {SUPPORTED_LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="pref-level" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Academic Level
            </label>
            <select
              id="pref-level"
              value={profile?.academicLevel || 'Undergraduate'}
              onChange={(e) => void updatePreferences({ academicLevel: e.target.value as AcademicLevel })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm"
            >
              {ACADEMIC_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="pref-cite" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Default Citation Style
            </label>
            <select
              id="pref-cite"
              value={profile?.defaultCitationStyle || 'APA'}
              onChange={(e) => void updatePreferences({ defaultCitationStyle: e.target.value as CitationStyle })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm"
            >
              {CITATION_STYLES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(profile?.reduceMotion)}
            onChange={(e) => {
              document.documentElement.classList.toggle('reduce-motion', e.target.checked);
              void updatePreferences({ reduceMotion: e.target.checked });
            }}
            className="accent-violet-600"
          />
          <span>Reduce ambient animations</span>
        </label>
      </section>

      {/* Security & Password */}
      {user && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Change Password</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Applies to accounts registered with email and password.
          </p>
          <form onSubmit={(e) => void handleChangePassword(e)} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="password"
              placeholder="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm"
            />
            <input
              type="password"
              placeholder="New password (8+ chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-slate-900 dark:bg-slate-700 px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
            >
              Update Password
            </button>
          </form>
        </section>
      )}

      {/* Personal Data Export & Account Deletion */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Personal Data</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Download all saved outlines, documents, chats, research reports, and concept maps as JSON.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              downloadTextFile(exportAllPersonalData(), 'essaycraft-personal-data.json', 'application/json');
              showToast('Downloaded personal data export');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            Download My Data
          </button>
        </div>

        {user && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-sm font-semibold text-red-600 dark:text-red-400">Delete Account</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Permanently deletes your Firebase account and clears local cached drafts. Type <strong>DELETE</strong> to confirm.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={confirmDeleteText}
                onChange={(e) => setConfirmDeleteText(e.target.value)}
                placeholder='Type "DELETE"'
                className="rounded-lg border border-red-500/30 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm"
              />
              <input
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Password (if email login)"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080B14] px-3 py-2 text-sm"
              />
              <button
                type="button"
                disabled={busy || confirmDeleteText !== 'DELETE'}
                onClick={() => void handleDelete()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-40"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Delete Account
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
