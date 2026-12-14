import { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, View } from 'react-native';
import { EMOTIONS } from '@/constants/moods';
import { radius } from '@/constants/theme';
import { usePhotoAttachment } from '@/hooks/usePhotoAttachment';
import { useTriggers } from '@/hooks/useTriggers';
import type { MoodLevel, NewMoodEntry } from '@/types';
import { MoodPicker } from './MoodPicker';
import { Button, Card, Chip, ChipRow, Field, Screen, T } from './ui';

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function EntryForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: Partial<NewMoodEntry>;
  submitLabel: string;
  onSubmit: (entry: NewMoodEntry) => Promise<void>;
}) {
  const { triggers, addTrigger } = useTriggers();
  const [mood, setMood] = useState<MoodLevel | null>(initial?.mood ?? null);
  const [emotions, setEmotions] = useState<string[]>(initial?.emotions ?? []);
  const [selectedTriggers, setTriggers] = useState<string[]>(initial?.triggers ?? []);
  const [note, setNote] = useState(initial?.note ?? '');
  const [newTrigger, setNewTrigger] = useState('');
  const [saving, setSaving] = useState(false);
  const photo = usePhotoAttachment(initial?.photoBase64 ?? null);

  const submit = async () => {
    if (!mood) return Alert.alert('Pick a mood', 'Choose how you feel before saving.');
    setSaving(true);
    try {
      await onSubmit({ mood, emotions, triggers: selectedTriggers, note: note.trim(), photoBase64: photo.photoBase64 });
    } catch (e) {
      Alert.alert('Could not save', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const addCustom = async () => {
    const t = newTrigger.trim();
    if (!t) return;
    setTriggers((s) => (s.includes(t) ? s : [...s, t]));
    setNewTrigger('');
    await addTrigger(t);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Screen>
        <Card>
          <T variant="heading">Mood</T>
          <MoodPicker value={mood} onChange={setMood} />
        </Card>

        <Card>
          <T variant="heading">What are you feeling?</T>
          <ChipRow>
            {EMOTIONS.map((e) => (
              <Chip key={e} label={e} selected={emotions.includes(e)} onPress={() => setEmotions((s) => toggle(s, e))} />
            ))}
          </ChipRow>
        </Card>

        <Card>
          <T variant="heading">What influenced it?</T>
          <T variant="small">Triggers help you spot patterns in Insights.</T>
          <ChipRow>
            {[...new Set([...triggers, ...selectedTriggers])].map((t) => (
              <Chip key={t} label={t} selected={selectedTriggers.includes(t)} onPress={() => setTriggers((s) => toggle(s, t))} />
            ))}
          </ChipRow>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}>
              <Field label="Add a trigger" value={newTrigger} onChangeText={setNewTrigger} placeholder="e.g. Exams" onSubmitEditing={addCustom} />
            </View>
            <Button title="Add" variant="secondary" onPress={addCustom} disabled={!newTrigger.trim()} />
          </View>
        </Card>

        <Card>
          <Field label="Journal note (optional)" value={note} onChangeText={setNote} multiline placeholder="What happened? What's on your mind?" maxLength={4000} />
        </Card>

        <Card>
          <T variant="heading">Photo (optional)</T>
          {photo.photoBase64 ? (
            <View style={{ gap: 8 }}>
              <Image source={{ uri: `data:image/jpeg;base64,${photo.photoBase64}` }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md }} />
              <Button title="Remove photo" variant="ghost" onPress={photo.clear} />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button title="📷 Camera" variant="secondary" onPress={photo.takePhoto} loading={photo.busy} style={{ flex: 1 }} />
              <Button title="🖼️ Library" variant="secondary" onPress={photo.pickFromLibrary} disabled={photo.busy} style={{ flex: 1 }} />
            </View>
          )}
        </Card>

        <Button title={submitLabel} onPress={submit} loading={saving} disabled={!mood} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
