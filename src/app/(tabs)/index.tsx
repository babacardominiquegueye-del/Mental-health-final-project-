import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { EntryCard } from '@/components/EntryCard';
import { Button, Card, Screen, T } from '@/components/ui';
import { EXERCISES } from '@/constants/exercises';
import { MOODS, moodFor } from '@/constants/moods';
import { radius } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useJournal } from '@/context/JournalContext';
import { useTheme } from '@/context/ThemeContext';
import { useMoodStats } from '@/hooks/useMoodStats';
import { greeting } from '@/lib/dates';

export default function Today() {
  const { profile, user } = useAuth();
  const { entries, loading, error } = useJournal();
  const { colors } = useTheme();
  const stats = useMoodStats(entries, 7);
  const name = profile?.displayName || user?.displayName || '';
  const latest = entries[0];
  // Suggest a calming exercise when the most recent mood is low
  const suggestion = latest && latest.mood <= 2 ? EXERCISES.find((e) => (e.suggestedForMood ?? 0) >= latest.mood) : null;

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <T variant="muted">{greeting()}{name ? `, ${name}` : ''}</T>
        <T variant="title">How are you feeling?</T>
      </View>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {MOODS.map((m) => (
            <Pressable
              key={m.level}
              accessibilityRole="button"
              accessibilityLabel={`Log ${m.label}`}
              onPress={() => router.push({ pathname: '/entry/new', params: { mood: String(m.level) } })}
              style={({ pressed }) => ({ alignItems: 'center', padding: 6, borderRadius: radius.md, opacity: pressed ? 0.6 : 1 })}
            >
              <T style={{ fontSize: 36 }}>{m.emoji}</T>
              <T variant="small">{m.label}</T>
            </Pressable>
          ))}
        </View>
        <T variant="small" style={{ textAlign: 'center' }}>
          {stats.loggedToday ? '✅ You checked in today. Log again any time.' : 'Tap a face to check in for today.'}
        </T>
      </Card>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Card style={{ flex: 1, alignItems: 'center' }}>
          <T style={{ fontSize: 26, fontWeight: '700' }}>🔥 {stats.currentStreak}</T>
          <T variant="small">day streak</T>
        </Card>
        <Card style={{ flex: 1, alignItems: 'center' }}>
          <T style={{ fontSize: 26, fontWeight: '700' }}>{stats.average ? moodFor(stats.average).emoji : '–'}</T>
          <T variant="small">overall average</T>
        </Card>
        <Card style={{ flex: 1, alignItems: 'center' }}>
          <T style={{ fontSize: 26, fontWeight: '700' }}>{stats.totalEntries}</T>
          <T variant="small">entries</T>
        </Card>
      </View>

      {suggestion ? (
        <Card style={{ backgroundColor: colors.surfaceAlt }}>
          <T variant="heading">Rough moment? 💜</T>
          <T variant="muted">Your last check-in was low. A short {suggestion.title.toLowerCase()} might help.</T>
          <Button title={`Start ${suggestion.title}`} onPress={() => router.push(`/exercise/${suggestion.id}`)} />
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T variant="heading">Recent</T>
        <Button title="See all" variant="ghost" onPress={() => router.push('/history')} style={{ paddingVertical: 4 }} />
      </View>
      {error ? <T style={{ color: colors.danger }}>Could not load entries: {error}</T> : null}
      {!loading && entries.length === 0 ? (
        <Card>
          <T variant="muted">No entries yet. Your first check-in takes 20 seconds.</T>
        </Card>
      ) : null}
      {entries.slice(0, 3).map((e) => (
        <EntryCard key={e.id} entry={e} />
      ))}
    </Screen>
  );
}
