import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import * as entriesApi from '@/services/entries';
import { sendEntryFollowUp } from '@/services/push';
import type { ExerciseSession, MoodEntry, NewMoodEntry } from '@/types';

interface JournalContextValue {
  entries: MoodEntry[];
  sessions: ExerciseSession[];
  loading: boolean;
  error: string | null;
  addEntry: (e: NewMoodEntry) => Promise<void>;
  editEntry: (id: string, e: Partial<NewMoodEntry>) => Promise<void>;
  removeEntry: (id: string) => Promise<void>;
  logSession: (exerciseId: string, durationSec: number) => Promise<void>;
}

const JournalContext = createContext<JournalContextValue | null>(null);
const NO_ENTRIES: MoodEntry[] = [];
const NO_SESSIONS: ExerciseSession[] = [];

/**
 * Holds ONE realtime Firestore listener for the signed-in user's entries and exercise
 * sessions, shared by every screen (instead of each screen opening its own listener).
 */
export function JournalProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid;
  // Snapshot data is tagged with the uid it belongs to, so a previous user's data is never
  // exposed after sign-out / account switch, and "loading" is derived instead of set in the effect.
  const [entriesState, setEntriesState] = useState<{ uid: string; entries: MoodEntry[]; error: string | null } | null>(null);
  const [sessionsState, setSessionsState] = useState<{ uid: string; sessions: ExerciseSession[] } | null>(null);

  useEffect(() => {
    if (!uid) return;
    const unsubEntries = entriesApi.subscribeToEntries(
      uid,
      (data) => setEntriesState({ uid, entries: data, error: null }),
      (e) => setEntriesState((prev) => ({ uid, entries: prev?.uid === uid ? prev.entries : [], error: e.message })),
    );
    const unsubSessions = entriesApi.subscribeToSessions(uid, (data) => setSessionsState({ uid, sessions: data }));
    return () => {
      unsubEntries();
      unsubSessions();
    };
  }, [uid]);

  const current = uid && entriesState?.uid === uid ? entriesState : null;
  const entries = current?.entries ?? NO_ENTRIES;
  const error = current?.error ?? null;
  const loading = !!uid && !current;
  const sessions = uid && sessionsState?.uid === uid ? sessionsState.sessions : NO_SESSIONS;

  const requireUid = useCallback(() => {
    if (!uid) throw new Error('Not signed in');
    return uid;
  }, [uid]);

  const addEntry = useCallback(async (e: NewMoodEntry) => {
    const id = requireUid();
    const previous = entries;
    await entriesApi.createEntry(id, e);
    // Supportive push (low mood) or streak celebration. Never blocks or fails the save.
    sendEntryFollowUp(id, e, previous).catch((err) => console.warn('Follow-up push failed', err));
  }, [requireUid, entries]);
  const editEntry = useCallback(async (id: string, e: Partial<NewMoodEntry>) => {
    await entriesApi.updateEntry(requireUid(), id, e);
  }, [requireUid]);
  const removeEntry = useCallback(async (id: string) => {
    await entriesApi.deleteEntry(requireUid(), id);
  }, [requireUid]);
  const logSession = useCallback(async (exerciseId: string, durationSec: number) => {
    await entriesApi.logExerciseSession(requireUid(), exerciseId, durationSec);
  }, [requireUid]);

  const value = useMemo(
    () => ({ entries, sessions, loading, error, addEntry, editEntry, removeEntry, logSession }),
    [entries, sessions, loading, error, addEntry, editEntry, removeEntry, logSession],
  );
  return <JournalContext.Provider value={value}>{children}</JournalContext.Provider>;
}

/** Custom hook: the user's journal entries + CRUD actions */
export function useJournal(): JournalContextValue {
  const ctx = useContext(JournalContext);
  if (!ctx) throw new Error('useJournal must be used inside <JournalProvider>');
  return ctx;
}
