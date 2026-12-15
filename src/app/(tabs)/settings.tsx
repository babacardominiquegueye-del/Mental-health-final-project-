import { useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import { Button, Card, Chip, ChipRow, Field, Screen, T } from '@/components/ui';
import { useAppLock } from '@/context/AppLockContext';
import { useAuth } from '@/context/AuthContext';
import { useTheme, type ThemePreference } from '@/context/ThemeContext';
import { usePushStatus } from '@/hooks/usePushNotifications';
import { useTriggers } from '@/hooks/useTriggers';
import { sendTestPush } from '@/services/push';
import { updateUserSettings } from '@/services/users';

const HOURS = [8, 12, 18, 20, 21, 22];
const fmtHour = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <T>{label}</T>
        {hint ? <T variant="small">{hint}</T> : null}
      </View>
      {children}
    </View>
  );
}

export default function Settings() {
  const { user, profile, signOut } = useAuth();
  const { preference, setPreference, colors } = useTheme();
  const lock = useAppLock();
  const { customTriggers, addTrigger, removeTrigger } = useTriggers();
  const [name, setName] = useState(profile?.displayName ?? '');
  const [newTrigger, setNewTrigger] = useState('');
  const [sending, setSending] = useState(false);
  const push = usePushStatus();
  const [showPushDebug, setShowPushDebug] = useState(false);

  // Re-sync the text field when the stored name changes (adjusting state during render, not in an effect).
  const [syncedName, setSyncedName] = useState(profile?.displayName);
  if (profile?.displayName !== syncedName) {
    setSyncedName(profile?.displayName);
    setName(profile?.displayName ?? '');
  }

  if (!user || !profile) return null;
  const save = (s: Parameters<typeof updateUserSettings>[1]) => updateUserSettings(user.uid, s).catch((e) => Alert.alert('Could not save', e.message));

  const testPush = async () => {
    setSending(true);
    try {
      const sent = await sendTestPush(user.uid);
      Alert.alert(
        'Sent',
        sent
          ? `A push is on its way to ${sent} device(s).`
          : `No registered devices yet.\n\nPermission on this device: ${push.permission}${push.error ? `\nError: ${push.error}` : ''}`,
      );
    } catch (e) {
      Alert.alert('Push failed', (e as Error).message + '\n\nCheck your internet connection and that the FCM key is uploaded to EAS (see README).');
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen>
      <T variant="title">Settings</T>

      <Card>
        <T variant="heading">Profile</T>
        <T variant="small">{profile.email}</T>
        <Field label="Display name" value={name} onChangeText={setName} onEndEditing={() => name.trim() && save({ displayName: name.trim() })} />
      </Card>

      <Card>
        <T variant="heading">Appearance</T>
        <ChipRow>
          {(['system', 'light', 'dark'] as ThemePreference[]).map((p) => (
            <Chip key={p} label={p === 'system' ? 'System' : p === 'light' ? '☀️ Light' : '🌙 Dark'} selected={preference === p} onPress={() => setPreference(p)} />
          ))}
        </ChipRow>
      </Card>

      <Card>
        <T variant="heading">Daily reminder</T>
        <Row label="Remind me to check in" hint="Sent from our server only if you haven't logged that day.">
          <Switch value={profile.reminderEnabled} onValueChange={(v) => save({ reminderEnabled: v })} trackColor={{ true: colors.primary }} />
        </Row>
        {profile.reminderEnabled ? (
          <ChipRow>
            {HOURS.map((h) => (
              <Chip key={h} label={fmtHour(h)} selected={profile.reminderHour === h} onPress={() => save({ reminderHour: h })} />
            ))}
          </ChipRow>
        ) : null}
        {/* Hidden debug: long-press to show this device's permission status and push token. */}
        <Pressable onLongPress={() => setShowPushDebug((v) => !v)} accessibilityHint="Long-press to show push debug info">
          <T variant="small">Time zone: {profile.timezone} · {profile.expoPushTokens.length} device(s) registered</T>
        </Pressable>
        {showPushDebug ? (
          <T variant="small">
            Permission: {push.permission}
            {'\n'}Token: {push.token ?? 'none'}
            {'\n'}Saved on profile: {push.token ? (profile.expoPushTokens.includes(push.token) ? 'yes' : 'no') : '-'}
            {push.error ? `\nError: ${push.error}` : ''}
          </T>
        ) : null}
        <Button title="Send me a test push" variant="secondary" onPress={testPush} loading={sending} />
      </Card>

      <Card>
        <T variant="heading">Privacy</T>
        <Row label="Biometric app lock" hint={lock.available ? 'Require Face ID / fingerprint to open the journal.' : 'No biometrics or passcode set up on this device.'}>
          <Switch
            value={lock.enabled}
            disabled={!lock.available}
            onValueChange={async (v) => {
              const ok = await lock.setEnabled(v);
              if (!ok) Alert.alert('Not enabled', 'Authentication was cancelled.');
            }}
            trackColor={{ true: colors.primary }}
          />
        </Row>
      </Card>

      <Card>
        <T variant="heading">My triggers</T>
        <T variant="small">Add your own triggers to tag entries with. Long-press to remove.</T>
        <ChipRow>
          {customTriggers.map((t) => (
            <Chip key={t} label={`${t} ✕`} onPress={() => removeTrigger(t)} onLongPress={() => removeTrigger(t)} />
          ))}
        </ChipRow>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Field label="New trigger" value={newTrigger} onChangeText={setNewTrigger} placeholder="e.g. Commute" />
          </View>
          <Button
            title="Add"
            onPress={() => {
              addTrigger(newTrigger);
              setNewTrigger('');
            }}
            disabled={!newTrigger.trim()}
          />
        </View>
      </Card>

      <Button title="Sign out" variant="danger" onPress={() => signOut()} />
    </Screen>
  );
}
