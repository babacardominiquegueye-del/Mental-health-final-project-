import type { Timestamp } from 'firebase/firestore';

/** 1 = awful … 5 = great */
export type MoodLevel = 1 | 2 | 3 | 4 | 5;

export interface MoodEntry {
  id: string;
  mood: MoodLevel;
  emotions: string[];
  triggers: string[];
  note: string;
  /** Small JPEG, base64 (no data: prefix). Kept in Firestore to avoid needing Cloud Storage. */
  photoBase64?: string | null;
  /** YYYY-MM-DD in the user's local time zone, used for streaks and "already logged today" checks. */
  dateKey: string;
  createdAt: Timestamp | null;
}

export type NewMoodEntry = Omit<MoodEntry, 'id' | 'createdAt' | 'dateKey'>;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  reminderEnabled: boolean;
  /** Local hour (0–23) for the daily reminder push. */
  reminderHour: number;
  timezone: string;
  customTriggers: string[];
  expoPushTokens: string[];
}

export interface ExerciseSession {
  id: string;
  exerciseId: string;
  durationSec: number;
  completedAt: Timestamp | null;
}
