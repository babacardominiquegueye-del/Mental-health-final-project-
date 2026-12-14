import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EntryCard } from '@/components/EntryCard';
import { Chip, ChipRow, Field, T } from '@/components/ui';
import { MOODS } from '@/constants/moods';
import { useJournal } from '@/context/JournalContext';
import { useTheme } from '@/context/ThemeContext';

export default function History() {
  const { entries, loading } = useJournal();
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const [moodFilter, setMoodFilter] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (moodFilter && e.mood !== moodFilter) return false;
      if (!q) return true;
      return [e.note, ...(e.triggers ?? []), ...(e.emotions ?? [])].some((s) => s?.toLowerCase().includes(q));
    });
  }, [entries, search, moodFilter]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={filtered}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 4 }}>
            <T variant="title">Journal</T>
            <Field label="Search notes, triggers, emotions" value={search} onChangeText={setSearch} placeholder="e.g. work, sleep, anxious" />
            <ChipRow>
              <Chip label="All" selected={moodFilter === null} onPress={() => setMoodFilter(null)} />
              {MOODS.map((m) => (
                <Chip key={m.level} label={`${m.emoji} ${m.label}`} selected={moodFilter === m.level} onPress={() => setMoodFilter(m.level)} />
              ))}
            </ChipRow>
          </View>
        }
        ListEmptyComponent={loading ? undefined : <T variant="muted">No entries match.</T>}
        renderItem={({ item }) => <EntryCard entry={item} />}
      />
    </SafeAreaView>
  );
}
