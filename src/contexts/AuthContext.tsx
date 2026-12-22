import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseReady, testConnection } from '../lib/firebase';
import { runGooglePopupWithRedirectFallback } from '../utils/authRedirect';
import {
  checkIsAdminInCloud,
  loadUserProfileFromCloud,
  saveUserProfileToCloud,
} from '../services/firestoreStore';
import type { AcademicLevel, CitationStyle, SupportedLanguage, UserProfile } from '../types/essaycraft';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  updateUserDisplayName: (name: string) => Promise<void>;
  updateUserPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  updatePreferences: (patch: Partial<Pick<UserProfile, 'preferredLanguage' | 'academicLevel' | 'defaultCitationStyle' | 'writingGoalWords' | 'reduceMotion' | 'fontSizeScale'>>) => Promise<void>;
  deleteAccount: (currentPassword?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters with letters and numbers.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google Sign-In was cancelled before completion.';
    case 'auth/popup-blocked':
      return 'Pop-up sign-in was blocked by your browser. Please allow pop-ups for this site and click Continue with Google again.';
    case 'auth/cancelled-popup-request':
      return 'Another Google Sign-In request interrupted the pop-up. Please try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Firebase sign-in yet. Add it under Firebase Console > Authentication > Settings > Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in the Firebase console. You can use Google Sign-In now, or enable Email/Password under Firebase Console > Authentication > Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error while reaching authentication servers. Check your internet connection.';
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign back in before completing this sensitive action.';
    default:
      return err instanceof Error ? err.message : 'Authentication request failed.';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const hydrateProfile = async (fbUser: User) => {
    const base: UserProfile = {
      uid: fbUser.uid,
      displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Scholar',
      email: fbUser.email || '',
      photoURL: fbUser.photoURL || undefined,
      emailVerified: fbUser.emailVerified,
      preferredLanguage: 'English' as SupportedLanguage,
      academicLevel: 'Undergraduate' as AcademicLevel,
      defaultCitationStyle: 'APA' as CitationStyle,
      writingGoalWords: 1500,
      reduceMotion: false,
      fontSizeScale: 'normal',
      createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
    };
    setProfile(base);

    try {
      const cloud = await loadUserProfileFromCloud(fbUser.uid);
      if (cloud) {
        setProfile((prev) => (prev ? { ...prev, ...cloud, emailVerified: fbUser.emailVerified } : base));
      } else {
        await saveUserProfileToCloud(base);
      }
    } catch {
      // Keep local profile if Firestore rules/network delay occurs
    }

    try {
      const adminFlag = fbUser.emailVerified ? await checkIsAdminInCloud(fbUser.uid) : false;
      setIsAdmin(adminFlag);
    } catch {
      setIsAdmin(false);
    }
  };

  useEffect(() => {
    if (!isFirebaseReady() || !auth) {
      setAuthReady(true);
      return;
    }

    void testConnection();
    void getRedirectResult(auth).catch(() => {
      // Ignore stale redirect errors on initial load; onAuthStateChanged handles signed-in sessions
    });
    const safetyTimer = window.setTimeout(() => setAuthReady(true), 3000);
    let unsub: (() => void) | undefined;
    try {
      unsub = onAuthStateChanged(
        auth,
        (fbUser) => {
          window.clearTimeout(safetyTimer);
          setUser(fbUser);
          if (fbUser) {
            void hydrateProfile(fbUser).finally(() => setAuthReady(true));
          } else {
            setProfile(null);
            setIsAdmin(false);
            setAuthReady(true);
          }
        },
        () => {
          window.clearTimeout(safetyTimer);
          setAuthReady(true);
        }
      );
    } catch {
      window.clearTimeout(safetyTimer);
      setAuthReady(true);
    }
    return () => {
      window.clearTimeout(safetyTimer);
      unsub?.();
    };
  }, []);

  const ensureAuthAvailable = () => {
    if (!isFirebaseReady() || !auth) {
      throw new Error('Cloud authentication is unavailable in this browser session. Local workspace mode remains active.');
    }
  };

  const signInWithGoogle = async () => {
    ensureAuthAvailable();
    try {
      await runGooglePopupWithRedirectFallback(
        () => signInWithPopup(auth, googleProvider),
        () => signInWithRedirect(auth, googleProvider)
      );
    } catch (err) {
      throw new Error(friendlyAuthError(err));
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    ensureAuthAvailable();
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      throw new Error(friendlyAuthError(err));
    }
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    ensureAuthAvailable();
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() });
      await sendEmailVerification(cred.user);
      setUser(cred.user);
      await hydrateProfile(cred.user);
    } catch (err) {
      throw new Error(friendlyAuthError(err));
    }
  };

  const sendResetEmail = async (email: string) => {
    ensureAuthAvailable();
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(friendlyAuthError(err));
    }
  };

  const resendVerification = async () => {
    if (!auth.currentUser) throw new Error('You must be signed in.');
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      throw new Error(friendlyAuthError(err));
    }
  };

  const refreshUser = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setUser(auth.currentUser);
    setProfile((prev) =>
      prev ? { ...prev, emailVerified: Boolean(auth.currentUser?.emailVerified) } : prev
    );
  };

  const logout = async () => {
    await signOut(auth);
  };

  const updateUserDisplayName = async (name: string) => {
    if (!auth.currentUser || !profile) throw new Error('Please sign in first.');
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Display name cannot be empty.');
    await updateProfile(auth.currentUser, { displayName: trimmed });
    const next = { ...profile, displayName: trimmed };
    setProfile(next);
    await saveUserProfileToCloud(next);
  };

  const updateUserPassword = async (currentPassword: string, newPassword: string) => {
    if (!auth.currentUser || !auth.currentUser.email) {
      throw new Error('Password changes apply to email/password accounts.');
    }
    try {
      const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
      await reauthenticateWithCredential(auth.currentUser, cred);
      await updatePassword(auth.currentUser, newPassword);
    } catch (err) {
      throw new Error(friendlyAuthError(err));
    }
  };

  const updatePreferences = async (
    patch: Partial<
      Pick<
        UserProfile,
        | 'preferredLanguage'
        | 'academicLevel'
        | 'defaultCitationStyle'
        | 'writingGoalWords'
        | 'reduceMotion'
        | 'fontSizeScale'
      >
    >
  ) => {
    if (!profile) return;
    const next = { ...profile, ...patch };
    setProfile(next);
    if (auth.currentUser) {
      try {
        await saveUserProfileToCloud(next);
      } catch {
        // Keep local preference update active
      }
    }
  };

  const deleteAccount = async (currentPassword?: string) => {
    const current = auth.currentUser;
    if (!current) throw new Error('No signed-in account found.');
    try {
      if (currentPassword && current.email) {
        const cred = EmailAuthProvider.credential(current.email, currentPassword);
        await reauthenticateWithCredential(current, cred);
      }
      await deleteUser(current);
      localStorage.removeItem('essaycraft_workspace_v1');
    } catch (err) {
      throw new Error(friendlyAuthError(err));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendResetEmail,
        resendVerification,
        refreshUser,
        logout,
        updateUserDisplayName,
        updateUserPassword,
        updatePreferences,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
