import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, View } from 'react-native';
import { EntryForm } from '@/components/EntryForm';
import { Button, Card, ChipRow, Chip, Screen, T } from '@/components/ui';
import { moodFor } from '@/constants/moods';
import { radius } from '@/constants/theme';
import { useJournal } from '@/context/JournalContext';
import { formatDateTime } from '@/lib/dates';

export default function EntryDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { entries, editEntry, removeEntry } = useJournal();
  const [editing, setEditing] = useState(false);
  const entry = entries.find((e) => e.id === id);

  if (!entry) {
    return (
      <Screen>
        <T variant="muted">This entry no longer exists.</T>
      </Screen>
    );
  }

  if (editing) {
    return (
      <>
        <Stack.Screen options={{ title: 'Edit entry' }} />
        <EntryForm
          initial={entry}
          submitLabel="Save changes"
          onSubmit={async (e) => {
            await editEntry(entry.id, e);
            setEditing(false);
          }}
        />
      </>
    );
  }

  const mood = moodFor(entry.mood);
  const confirmDelete = () =>
    Alert.alert('Delete entry?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeEntry(entry.id);
          router.back();
        },
      },
    ]);

  return (
    <Screen>
      <Card style={{ alignItems: 'center' }}>
        <T style={{ fontSize: 64 }}>{mood.emoji}</T>
        <T variant="title">{mood.label}</T>
        <T variant="small">{formatDateTime(entry.createdAt?.toDate?.() ?? new Date())}</T>
      </Card>
      {entry.emotions?.length ? (
        <Card>
          <T variant="heading">Feelings</T>
          <ChipRow>{entry.emotions.map((e) => <Chip key={e} label={e} selected />)}</ChipRow>
        </Card>
      ) : null}
      {entry.triggers?.length ? (
        <Card>
          <T variant="heading">Triggers</T>
          <ChipRow>{entry.triggers.map((t) => <Chip key={t} label={t} />)}</ChipRow>
        </Card>
      ) : null}
      {entry.note ? (
        <Card>
          <T variant="heading">Note</T>
          <T>{entry.note}</T>
        </Card>
      ) : null}
      {entry.photoBase64 ? (
        <Image source={{ uri: `data:image/jpeg;base64,${entry.photoBase64}` }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg }} />
      ) : null}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Button title="Edit" variant="secondary" onPress={() => setEditing(true)} style={{ flex: 1 }} />
        <Button title="Delete" variant="danger" onPress={confirmDelete} style={{ flex: 1 }} />
      </View>
    </Screen>
  );
}
