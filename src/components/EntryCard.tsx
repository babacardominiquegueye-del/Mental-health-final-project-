import { router } from 'expo-router';
import { Image, Pressable, View } from 'react-native';
import { moodFor } from '@/constants/moods';
import { radius } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';
import { formatDateTime } from '@/lib/dates';
import type { MoodEntry } from '@/types';
import { Card, T } from './ui';

export function EntryCard({ entry }: { entry: MoodEntry }) {
  const { colors } = useTheme();
  const mood = moodFor(entry.mood);
  const date = entry.createdAt?.toDate?.() ?? new Date();
  const tags = [...(entry.emotions ?? []), ...(entry.triggers ?? []).map((t) => `#${t}`)];
  return (
    <Pressable onPress={() => router.push(`/entry/${entry.id}`)} accessibilityRole="button" accessibilityLabel={`${mood.label} entry, ${formatDateTime(date)}`}>
      <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: mood.color + '33', alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontSize: 28 }}>{mood.emoji}</T>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="heading">{mood.label}</T>
          <T variant="small">{formatDateTime(date)}</T>
          {entry.note ? <T variant="muted" numberOfLines={2}>{entry.note}</T> : null}
          {tags.length ? <T variant="small" numberOfLines={1} style={{ color: colors.primary }}>{tags.join(' · ')}</T> : null}
        </View>
        {entry.photoBase64 ? (
          <Image source={{ uri: `data:image/jpeg;base64,${entry.photoBase64}` }} style={{ width: 52, height: 52, borderRadius: radius.sm }} />
        ) : null}
      </Card>
    </Pressable>
  );
}
