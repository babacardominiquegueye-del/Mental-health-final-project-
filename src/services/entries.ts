import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '@/lib/firebase';
import { toDateKey } from '@/lib/dates';
import type { ExerciseSession, MoodEntry, NewMoodEntry } from '@/types';

const entriesCol = (uid: string) => collection(db, 'users', uid, 'entries');
const sessionsCol = (uid: string) => collection(db, 'users', uid, 'sessions');

export function subscribeToEntries(
  uid: string,
  onData: (entries: MoodEntry[]) => void,
  onError: (e: Error) => void,
  max = 365,
): Unsubscribe {
  const q = query(entriesCol(uid), orderBy('createdAt', 'desc'), limit(max));
  // includeMetadataChanges lets locally-written (pending) entries show instantly, even offline.
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as Omit<MoodEntry, 'id'>) }))),
    onError,
  );
}

export function createEntry(uid: string, entry: NewMoodEntry) {
  return addDoc(entriesCol(uid), { ...entry, dateKey: toDateKey(), createdAt: serverTimestamp() });
}

export function updateEntry(uid: string, id: string, entry: Partial<NewMoodEntry>) {
  return updateDoc(doc(entriesCol(uid), id), entry);
}

export function deleteEntry(uid: string, id: string) {
  return deleteDoc(doc(entriesCol(uid), id));
}

export function logExerciseSession(uid: string, exerciseId: string, durationSec: number) {
  return addDoc(sessionsCol(uid), { exerciseId, durationSec, completedAt: serverTimestamp() });
}

export function subscribeToSessions(uid: string, onData: (s: ExerciseSession[]) => void): Unsubscribe {
  const q = query(sessionsCol(uid), orderBy('completedAt', 'desc'), limit(200));
  return onSnapshot(q, (snap) =>
    onData(snap.docs.map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as Omit<ExerciseSession, 'id'>) }))),
  );
}

/** Asks the Cloud Function to send a remote push to all of this user's devices. */
export async function requestTestPush(): Promise<{ sent: number }> {
  const fn = httpsCallable<void, { sent: number }>(functions, 'sendTestPush');
  const res = await fn();
  return res.data;
}
