import type { MoodLevel } from '@/types';

export interface MoodOption {
  level: MoodLevel;
  emoji: string;
  label: string;
  color: string;
}

export const MOODS: MoodOption[] = [
  { level: 1, emoji: '😞', label: 'Awful', color: '#E5737A' },
  { level: 2, emoji: '😕', label: 'Low', color: '#F2A65A' },
  { level: 3, emoji: '😐', label: 'Okay', color: '#E8C94A' },
  { level: 4, emoji: '🙂', label: 'Good', color: '#7CC48A' },
  { level: 5, emoji: '😄', label: 'Great', color: '#5AA9E6' },
];

export const moodFor = (level: number): MoodOption =>
  MOODS.find((m) => m.level === Math.round(level)) ?? MOODS[2];

export const EMOTIONS = [
  'Calm', 'Grateful', 'Happy', 'Hopeful', 'Proud', 'Energetic',
  'Anxious', 'Stressed', 'Sad', 'Lonely', 'Angry', 'Tired', 'Overwhelmed', 'Bored',
];

export const DEFAULT_TRIGGERS = [
  'Work', 'School', 'Sleep', 'Family', 'Friends', 'Relationship',
  'Health', 'Exercise', 'Money', 'Social media', 'Weather', 'Food',
];
