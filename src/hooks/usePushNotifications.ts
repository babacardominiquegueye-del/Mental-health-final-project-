import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import { addPushToken } from '@/services/users';

// Show notifications as banners even when the app is in the foreground.
if (Platform.OS !== 'web') Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/* ---------- Shared push state (read by Settings' debug line and by sign-out) ---------- */

export interface PushStatus {
  /** 'granted' | 'denied' | 'undetermined' | 'unsupported' | 'unknown' */
  permission: string;
  token: string | null;
  error: string | null;
}

let pushState: PushStatus = { permission: 'unknown', token: null, error: null };
const listeners = new Set<() => void>();
function setPushState(patch: Partial<PushStatus>) {
  pushState = { ...pushState, ...patch };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Current permission status, Expo push token and last registration error. */
export function usePushStatus(): PushStatus {
  return useSyncExternalStore(subscribe, () => pushState, () => pushState);
}

/** This device's Expo push token, if registered (used to unregister it on sign-out). */
export const currentPushToken = () => pushState.token;

/* ---------- Registration ---------- */

let deniedAlertShown = false;

// One registration at a time: concurrent callers (launch + token listener) share the same promise.
let inFlight: Promise<string | null> | null = null;
function registerForPushNotificationsAsync(): Promise<string | null> {
  inFlight ??= doRegister().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function doRegister(): Promise<string | null> {
  if (Platform.OS === 'web') {
    setPushState({ permission: 'unsupported' });
    return null;
  }

  // Android 8+: the channel must exist before the permission prompt / token request.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#7C6CF2',
    });
  }

  if (!Device.isDevice) {
    setPushState({ permission: 'unsupported', error: 'Push notifications need a physical device.' });
    console.warn('[push] Push notifications need a physical device.');
    return null;
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  let status = existing;
  if (existing !== 'granted') {
    status = (await Notifications.requestPermissionsAsync()).status;
  }
  setPushState({ permission: status });
  if (status !== 'granted') {
    console.warn(`[push] Notification permission is "${status}".`);
    if (status === 'denied' && !deniedAlertShown) {
      deniedAlertShown = true;
      Alert.alert(
        'Notifications are off',
        'Allow notifications for this app to receive reminders and check-in follow-ups.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open settings', onPress: () => Linking.openSettings() },
        ],
      );
    }
    return null;
  }

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    const msg = 'Missing EAS projectId in app.config.ts (extra.eas.projectId).';
    setPushState({ error: msg });
    console.warn('[push] ' + msg);
    return null;
  }
  // getExpoPushTokenAsync can hang forever (no APNs/FCM answer, VPN, network): turn that into a visible error.
  const TOKEN_TIMEOUT_MS = 20000;
  const { data } = await Promise.race([
    Notifications.getExpoPushTokenAsync({ projectId }),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`No push token after ${TOKEN_TIMEOUT_MS / 1000}s (device could not reach Apple/Google push service or Expo).`)), TOKEN_TIMEOUT_MS),
    ),
  ]);
  setPushState({ token: data, error: null });
  return data;
}

/**
 * Custom hook: registers this device for remote push and stores the Expo push token on the
 * user's Firestore profile (so the app and the daily-reminder job can reach it), then deep-links on tap.
 *
 * `registeredTokens` is the profile's token list, or undefined while the profile document is not
 * loaded yet: registration waits for it, so a brand-new account's profile creation cannot race with
 * (and wipe) the token. Runs on every launch while signed in, and again whenever this device's token
 * is missing from the profile (e.g. removed by the server after a DeviceNotRegistered error).
 */
export function usePushNotifications(uid: string | undefined, registeredTokens: string[] | undefined) {
  const { token } = usePushStatus();
  const profileReady = registeredTokens !== undefined;
  const missing = !!token && profileReady && !registeredTokens.includes(token);

  // 1) Ask permission + get the token once per launch, after sign-in and once the profile exists.
  useEffect(() => {
    if (!uid || !profileReady || Platform.OS === 'web') return;
    registerForPushNotificationsAsync().catch((e) => {
      const msg = String(e?.message ?? e);
      setPushState({ error: msg });
      console.warn('[push] Registration failed:', msg);
    });
  }, [uid, profileReady]);

  // 2) Save the token on the profile whenever it is not there yet.
  useEffect(() => {
    if (!uid || !token || !missing) return;
    addPushToken(uid, token, registeredTokens ?? [])
      .then(() => console.log('[push] Token saved for this user.'))
      .catch((e) => {
        const msg = `Could not save the push token: ${e?.message ?? e}`;
        setPushState({ error: msg });
        console.warn('[push] ' + msg);
      });
    // registeredTokens is read for the cap only; `missing` already tracks the relevant change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, token, missing]);

  // 3) The OS can rotate the native token: fetch the matching Expo token again.
  useEffect(() => {
    if (!uid || Platform.OS === 'web') return;
    // The listener also fires when the native token is first obtained (getExpoPushTokenAsync does that
    // itself), so only refresh when the native token really changed, otherwise it loops.
    let lastNative: string | null = null;
    const sub = Notifications.addPushTokenListener(({ data }) => {
      const native = typeof data === 'string' ? data : JSON.stringify(data);
      const changed = lastNative !== null && lastNative !== native;
      lastNative = native;
      if (!changed) return;
      registerForPushNotificationsAsync().catch((e) => console.warn('[push] Token refresh failed:', e?.message ?? e));
    });
    return () => sub.remove();
  }, [uid]);

  // Navigate when the user taps a notification. Payload `data.url` is set by the sender (src/services/push.ts or scripts/daily-reminder).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (n: Notifications.Notification) => {
      const url = n.request.content.data?.url;
      if (typeof url === 'string') router.push(url as never);
    };
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last.notification);
    const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification));
    return () => sub.remove();
  }, []);
}
