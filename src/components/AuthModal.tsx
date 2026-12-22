import React, { useEffect, useState } from 'react';
import { signInWithPopup, signInWithRedirect } from 'firebase/auth';
import { Eye, EyeOff, Loader2, Lock, Mail, User, X } from 'lucide-react';
import { friendlyAuthError, useAuth } from '../contexts/AuthContext';
import { auth, googleProvider, isFirebaseReady } from '../lib/firebase';
import { isPopupBlockedError } from '../utils/authRedirect';
import { evaluatePasswordStrength } from '../utils/passwordStrength';
import { EssayCraftLogo } from './BrandVisuals';

interface AuthModalProps {
  initialMode?: 'login' | 'register' | 'forgot';
  onClose: () => void;
  onSuccess: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  initialMode = 'login',
  onClose,
  onSuccess,
}) => {
  const { signInWithEmail, registerWithEmail, sendResetEmail } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const strength = evaluatePasswordStrength(password);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'forgot') {
        await sendResetEmail(email);
        setNotice('Password reset instructions have been sent to your email address.');
      } else if (mode === 'login') {
        if (!password) {
          setError('Please enter your password.');
          setLoading(false);
          return;
        }
        await signInWithEmail(email, password);
        onSuccess();
      } else {
        if (name.trim().length < 2) {
          setError('Please enter your full name.');
          setLoading(false);
          return;
        }
        if (password.length < 8) {
          setError('Password must be at least 8 characters long.');
          setLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          setLoading(false);
          return;
        }
        if (!acceptedTerms) {
          setError('Please accept the Terms of Service and Privacy Policy.');
          setLoading(false);
          return;
        }
        await registerWithEmail(name, email, password);
        setNotice('Account created! Please check your email inbox to verify your address.');
        setTimeout(() => onSuccess(), 1200);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = () => {
    try {
      const popupPromise = signInWithPopup(auth, googleProvider);
      setError('');
      setNotice('');
      setLoading(true);
      void popupPromise
        .then(() => {
          setLoading(false);
          onSuccess();
        })
        .catch(async (err) => {
          if (isPopupBlockedError(err)) {
            try {
              await signInWithRedirect(auth, googleProvider);
              return;
            } catch (redirectErr) {
              setError(friendlyAuthError(redirectErr));
              setLoading(false);
              return;
            }
          }
          setError(friendlyAuthError(err));
          setLoading(false);
        });
    } catch (err) {
      if (isPopupBlockedError(err) && auth && googleProvider) {
        setError('');
        setNotice('');
        setLoading(true);
        void signInWithRedirect(auth, googleProvider).catch((redirectErr) => {
          setLoading(false);
          setError(friendlyAuthError(redirectErr));
        });
        return;
      }
      setLoading(false);
      setError(
        !isFirebaseReady() || !auth || !googleProvider
          ? 'Cloud authentication is unavailable in this browser session. Local workspace mode remains active.'
          : friendlyAuthError(err)
      );
    }
  };

  const barColors = ['bg-red-500', 'bg-orange-500', 'bg-amber-400', 'bg-cyan-400', 'bg-emerald-400'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'login' ? 'Sign in to EssayCraft AI' : mode === 'register' ? 'Create account' : 'Reset password'}
    >
      <div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1424] p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication modal"
          className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 mb-5">
          <EssayCraftLogo size={28} />
          <span className="font-display text-lg font-semibold text-slate-900 dark:text-white">EssayCraft AI</span>
        </div>

        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
          {mode === 'login' ? 'Welcome back' : mode === 'register' ? 'Create your account' : 'Reset your password'}
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {mode === 'login'
            ? 'Sign in to sync your outlines, documents, and research.'
            : mode === 'register'
              ? 'Save your academic work securely across every device.'
              : 'Enter your email and we will send a password reset link.'}
        </p>

        {mode !== 'forgot' && (
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogle}
            className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
              <path fill="#34A853" d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.25 0-6.01-2.19-7-5.14H1.01v3.14C3.02 21.17 7.21 24 12 24z" />
              <path fill="#FBBC05" d="M5 14.03c-.25-.74-.39-1.53-.39-2.34s.14-1.6.39-2.34V6.21H1.01C.37 7.49 0 8.95 0 10.5s.37 3.01 1.01 4.29L5 14.03z" />
              <path fill="#EA4335" d="M12 4.75c1.79 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.02 2.83 1.01 6.86L5 10c.99-2.95 3.75-5.25 7-5.25z" />
            </svg>
            <span>Continue with Google</span>
          </button>
        )}

        {mode !== 'forgot' && (
          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span>or use email</span>
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B14] pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-500"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B14] pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-500"
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="auth-password" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => { setMode('forgot'); setError(''); setNotice(''); }}
                    className="text-xs text-violet-600 dark:text-violet-400 hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden="true" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B14] pl-9 pr-10 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-500"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {mode === 'register' && password.length > 0 && (
                <div className="mt-2">
                  <div className="flex gap-1 h-1.5">
                    {[0, 1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className={`flex-1 rounded-full ${
                          idx < Math.max(1, strength.score)
                            ? barColors[strength.score]
                            : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Strength: <span className="font-medium text-slate-700 dark:text-slate-200">{strength.label}</span>
                    {strength.feedback[0] ? ` · ${strength.feedback[0]}` : ''}
                  </p>
                </div>
              )}
            </div>
          )}

          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-confirm" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Confirm Password
                </label>
                <input
                  id="auth-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#080B14] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-500"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 accent-violet-600"
                />
                <span>I agree to the Terms of Service and Privacy Policy.</span>
              </label>
            </>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 py-2.5 text-sm font-medium text-white hover:bg-violet-500 transition-colors disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Account'
                  : 'Send Reset Link'}
            </span>
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
          {mode === 'login' ? (
            <>
              New to EssayCraft AI?{' '}
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); setNotice(''); }}
                className="font-medium text-violet-600 dark:text-violet-400 hover:underline"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); setNotice(''); }}
                className="font-medium text-violet-600 dark:text-violet-400 hover:underline"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
