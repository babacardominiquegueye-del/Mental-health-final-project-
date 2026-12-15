import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { onSnapshot } from 'firebase/firestore';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { auth } from '@/lib/firebase';
import { currentPushToken } from '@/hooks/usePushNotifications';
import { ensureUserProfile, removePushToken, updateUserSettings, userDoc } from '@/services/users';
import type { UserProfile } from '@/types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  /** true until Firebase has restored (or ruled out) a persisted session */
  initializing: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          await ensureUserProfile(u.uid, u.email ?? '', u.displayName ?? '');
        } catch (e) {
          console.warn('Could not create profile', e);
        }
      } else {
        setProfile(null);
      }
      setInitializing(false);
    });
  }, []);

  // Live profile document (settings, triggers, push tokens)
  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      userDoc(user.uid),
      (snap) => {
        const d = snap.data();
        if (!d) return;
        setProfile({
          uid: user.uid,
          displayName: d.displayName ?? '',
          email: d.email ?? '',
          reminderEnabled: d.reminderEnabled ?? true,
          reminderHour: d.reminderHour ?? 20,
          timezone: d.timezone ?? 'UTC',
          customTriggers: d.customTriggers ?? [],
          expoPushTokens: d.expoPushTokens ?? [],
        });
      },
      (e) => console.warn('profile listener', e),
    );
  }, [user]);

  const signIn = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: name.trim() });
    // onAuthStateChanged may already be creating the profile; make sure it exists, then set the name.
    await ensureUserProfile(cred.user.uid, cred.user.email ?? email, name.trim()).catch(() => {});
    await updateUserSettings(cred.user.uid, { displayName: name.trim() });
  }, []);

  const signOut = useCallback(async () => {
    // Detach this device from the account first, so the next person to sign in here
    // doesn't keep receiving the previous user's reminders.
    const token = currentPushToken();
    const uid = auth.currentUser?.uid;
    if (token && uid) await removePushToken(uid, token).catch((e) => console.warn('[push] Could not unregister token', e));
    await fbSignOut(auth);
  }, []);
  const resetPassword = useCallback((email: string) => sendPasswordResetEmail(auth, email.trim()), []);

  const value = useMemo(
    () => ({ user, profile, initializing, signIn, signUp, signOut, resetPassword }),
    [user, profile, initializing, signIn, signUp, signOut, resetPassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Custom hook: current user, profile and auth actions */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** Maps Firebase auth error codes to friendly messages */
export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-email':
      return 'That email address looks invalid.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email or password is incorrect.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your connection.';
    default:
      return (e as Error)?.message ?? 'Something went wrong.';
  }
}
