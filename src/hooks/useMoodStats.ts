import { useMemo } from 'react';
import { addDays, toDateKey } from '@/lib/dates';
import type { MoodEntry } from '@/types';

export interface DayPoint {
  dateKey: string;
  label: string;
  /** average mood that day, or null if nothing logged */
  average: number | null;
}

export interface MoodStats {
  totalEntries: number;
  average: number | null;
  currentStreak: number;
  longestStreak: number;
  loggedToday: boolean;
  days: DayPoint[];
  distribution: Record<number, number>;
  topTriggers: { trigger: string; count: number; avgMood: number }[];
  /** triggers whose entries average lowest mood */
  hardestTriggers: { trigger: string; count: number; avgMood: number }[];
}

/** Custom hook: derives charts/streak data from journal entries (memoised). */
export function useMoodStats(entries: MoodEntry[], rangeDays = 14): MoodStats {
  return useMemo(() => {
    const byDay = new Map<string, number[]>();
    const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const triggerMap = new Map<string, { count: number; sum: number }>();
    let sum = 0;

    for (const e of entries) {
      sum += e.mood;
      distribution[e.mood] = (distribution[e.mood] ?? 0) + 1;
      const list = byDay.get(e.dateKey) ?? [];
      list.push(e.mood);
      byDay.set(e.dateKey, list);
      for (const t of e.triggers ?? []) {
        const cur = triggerMap.get(t) ?? { count: 0, sum: 0 };
        cur.count += 1;
        cur.sum += e.mood;
        triggerMap.set(t, cur);
      }
    }

    const today = new Date();
    const days: DayPoint[] = [];
    for (let i = rangeDays - 1; i >= 0; i--) {
      const d = addDays(today, -i);
      const key = toDateKey(d);
      const moods = byDay.get(key);
      days.push({
        dateKey: key,
        label: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
        average: moods ? moods.reduce((a, b) => a + b, 0) / moods.length : null,
      });
    }

    // Streaks: consecutive days with at least one entry
    let currentStreak = 0;
    for (let i = 0; ; i++) {
      const key = toDateKey(addDays(today, -i));
      if (byDay.has(key)) currentStreak++;
      else if (i === 0) continue; // today not logged yet doesn't break the streak
      else break;
    }
    const sortedKeys = [...byDay.keys()].sort();
    let longestStreak = 0;
    let run = 0;
    let prev: Date | null = null;
    for (const k of sortedKeys) {
      const d = new Date(`${k}T12:00:00`);
      run = prev && Math.round((d.getTime() - prev.getTime()) / 86_400_000) === 1 ? run + 1 : 1;
      longestStreak = Math.max(longestStreak, run);
      prev = d;
    }

    const triggers = [...triggerMap.entries()].map(([trigger, v]) => ({ trigger, count: v.count, avgMood: v.sum / v.count }));
    const topTriggers = [...triggers].sort((a, b) => b.count - a.count).slice(0, 6);
    const hardestTriggers = triggers.filter((t) => t.count >= 2).sort((a, b) => a.avgMood - b.avgMood).slice(0, 3);

    return {
      totalEntries: entries.length,
      average: entries.length ? sum / entries.length : null,
      currentStreak,
      longestStreak,
      loggedToday: byDay.has(toDateKey(today)),
      days,
      distribution,
      topTriggers,
      hardestTriggers,
    };
  }, [entries, rangeDays]);
}
