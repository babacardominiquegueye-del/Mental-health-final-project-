import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Platform } from 'react-native';
import { EntryForm } from '@/components/EntryForm';
import { useJournal } from '@/context/JournalContext';
import type { MoodLevel } from '@/types';

export default function NewEntry() {
  const { mood } = useLocalSearchParams<{ mood?: string }>();
  const { addEntry } = useJournal();
  const initialMood = mood && /^[1-5]$/.test(mood) ? (Number(mood) as MoodLevel) : undefined;

  return (
    <EntryForm
      initial={{ mood: initialMood }}
      submitLabel="Save entry"
      onSubmit={async (entry) => {
        // Don't await the server round-trip: Firestore applies the write locally (and queues it
        // if offline), so the entry appears immediately via the realtime listener.
        addEntry(entry).catch((e) => console.warn('save failed', e));
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }}
    />
  );
}
