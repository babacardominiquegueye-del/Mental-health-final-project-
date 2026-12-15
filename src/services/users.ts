import { arrayRemove, arrayUnion, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { deviceTimezone } from '@/lib/dates';
import type { UserProfile } from '@/types';

export const userDoc = (uid: string) => doc(db, 'users', uid);

/** Creates the profile document on first sign-in (idempotent). */
export async function ensureUserProfile(uid: string, email: string, displayName: string) {
  const ref = userDoc(uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    // Keep the time zone fresh so the server-side reminder fires at the right local hour.
    await updateDoc(ref, { timezone: deviceTimezone() });
    return;
  }
  await setDoc(ref, {
    displayName,
    email,
    reminderEnabled: true,
    reminderHour: 20,
    timezone: deviceTimezone(),
    customTriggers: [],
    expoPushTokens: [],
    createdAt: serverTimestamp(),
  });
}

export type ProfileSettings = Partial<Pick<UserProfile, 'displayName' | 'reminderEnabled' | 'reminderHour' | 'customTriggers'>>;

export function updateUserSettings(uid: string, settings: ProfileSettings) {
  return updateDoc(userDoc(uid), { ...settings, timezone: deviceTimezone() });
}

/** Max tokens per profile, enforced by firestore.rules (validProfile). */
const MAX_PUSH_TOKENS = 10;

/**
 * Adds this device's token. At the cap the oldest tokens are dropped, otherwise the security
 * rules would reject the write and the new device could never register.
 */
export function addPushToken(uid: string, token: string, current: string[] = []) {
  if (current.includes(token)) return Promise.resolve();
  if (current.length < MAX_PUSH_TOKENS) return updateDoc(userDoc(uid), { expoPushTokens: arrayUnion(token) });
  return updateDoc(userDoc(uid), { expoPushTokens: [...current.slice(-(MAX_PUSH_TOKENS - 1)), token] });
}

export function removePushToken(uid: string, token: string) {
  return updateDoc(userDoc(uid), { expoPushTokens: arrayRemove(token) });
}
