import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { HBarList, MoodLineChart } from '@/components/MoodChart';
import { Card, Chip, ChipRow, Screen, T } from '@/components/ui';
import { exerciseById } from '@/constants/exercises';
import { MOODS, moodFor } from '@/constants/moods';
import { useJournal } from '@/context/JournalContext';
import { useMoodStats } from '@/hooks/useMoodStats';

const RANGES = [7, 14, 30] as const;

export default function Insights() {
  const { entries, sessions } = useJournal();
  const [range, setRange] = useState<(typeof RANGES)[number]>(14);
  const stats = useMoodStats(entries, range);
  const { width } = useWindowDimensions();
  const chartWidth = width - 32 - 32;

  const minutesCalm = Math.round(sessions.reduce((a, s) => a + (s.durationSec ?? 0), 0) / 60);
  const favourite = (() => {
    const counts = new Map<string, number>();
    sessions.forEach((s) => counts.set(s.exerciseId, (counts.get(s.exerciseId) ?? 0) + 1));
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    return top ? exerciseById(top[0])?.title : undefined;
  })();

  return (
    <Screen>
      <T variant="title">Insights</T>
      {entries.length === 0 ? (
        <Card>
          <T variant="muted">Log a few moods and your trends will appear here.</T>
        </Card>
      ) : (
        <>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T variant="heading">Mood trend</T>
              <ChipRow>
                {RANGES.map((r) => (
                  <Chip key={r} label={`${r}d`} selected={range === r} onPress={() => setRange(r)} />
                ))}
              </ChipRow>
            </View>
            <MoodLineChart days={stats.days} width={chartWidth} />
          </Card>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Card style={{ flex: 1 }}>
              <T variant="small">Current streak</T>
              <T variant="heading">🔥 {stats.currentStreak} days</T>
            </Card>
            <Card style={{ flex: 1 }}>
              <T variant="small">Longest streak</T>
              <T variant="heading">🏆 {stats.longestStreak} days</T>
            </Card>
          </View>

          <Card>
            <T variant="heading">Mood distribution</T>
            <HBarList items={MOODS.map((m) => ({ label: `${m.emoji} ${m.label}`, value: stats.distribution[m.level] ?? 0, color: m.color }))} />
          </Card>

          <Card>
            <T variant="heading">Most frequent triggers</T>
            {stats.topTriggers.length ? (
              <HBarList
                items={stats.topTriggers.map((t) => ({
                  label: t.trigger,
                  value: t.count,
                  color: moodFor(t.avgMood).color,
                  caption: `${t.count}× · avg ${moodFor(t.avgMood).emoji}`,
                }))}
              />
            ) : (
              <T variant="muted">Tag triggers in your entries to see patterns.</T>
            )}
          </Card>

          {stats.hardestTriggers.length ? (
            <Card>
              <T variant="heading">Triggers linked to low moods</T>
              {stats.hardestTriggers.map((t) => (
                <T key={t.trigger} variant="muted">
                  {moodFor(t.avgMood).emoji} {t.trigger} — average {t.avgMood.toFixed(1)} / 5 across {t.count} entries
                </T>
              ))}
            </Card>
          ) : null}
        </>
      )}

      <Card>
        <T variant="heading">Calm practice</T>
        <T variant="muted">
          {sessions.length} sessions · {minutesCalm} minutes{favourite ? ` · favourite: ${favourite}` : ''}
        </T>
      </Card>
    </Screen>
  );
}
