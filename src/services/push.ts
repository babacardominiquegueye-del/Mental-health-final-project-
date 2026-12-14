import { getDoc } from 'firebase/firestore';
import { removePushToken, userDoc } from '@/services/users';
import type { MoodEntry, NewMoodEntry } from '@/types';
import { addDays, toDateKey } from '@/lib/dates';

/**
 * Remote push without Cloud Functions (the project stays on the free Spark plan).
 *
 * The app sends notifications itself through the Expo Push API, which relays them to FCM
 * (Android) and APNs (iOS). The message goes out to every device registered on the user's
 * profile, so a push sent from the phone can also land on the user's other devices.
 * The daily reminder is sent by a scheduled GitHub Actions job instead (see scripts/daily-reminder).
 */

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

interface PushContent {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

interface Ticket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

const isExpoToken = (t: unknown): t is string => typeof t === 'string' && /^Expo(nent)?PushToken\[.+\]$/.test(t);

/** Sends one notification to all of the user's registered devices. Returns how many were accepted. */
export async function sendPushToUser(uid: string, content: PushContent): Promise<number> {
  const snap = await getDoc(userDoc(uid));
  const tokens: string[] = (snap.get('expoPushTokens') ?? []).filter(isExpoToken);
  if (!tokens.length) return 0;

  const messages = tokens.map((to) => ({ to, sound: 'default', channelId: 'default', ...content }));
  const res = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(messages),
  });
  if (!res.ok) throw new Error(`Expo push service answered ${res.status}`);

  const { data } = (await res.json()) as { data: Ticket[] };
  let sent = 0;
  const dead: string[] = [];
  data.forEach((ticket, i) => {
    if (ticket.status === 'ok') sent++;
    else if (ticket.details?.error === 'DeviceNotRegistered') dead.push(tokens[i]);
    else console.warn('Expo push ticket error', ticket.message);
  });
  // Clean up tokens of uninstalled apps so they don't pile up on the profile.
  await Promise.all(dead.map((t) => removePushToken(uid, t).catch(() => undefined)));
  return sent;
}

/** "Send me a test push" button in Settings. */
export function sendTestPush(uid: string) {
  return sendPushToUser(uid, {
    title: 'Hello from Serene 👋',
    body: 'Remote push notifications are working.',
    data: { url: '/calm' },
  });
}

const TENSE_EMOTIONS = ['Anxious', 'Stressed', 'Overwhelmed'];

/**
 * Follow-up push after a new entry: a calming exercise after a low mood (1 or 2), or a
 * celebration when this entry completes a 7-day streak. `previous` are the entries that
 * existed before this one.
 */
export function sendEntryFollowUp(uid: string, entry: NewMoodEntry, previous: MoodEntry[]) {
  if (entry.mood <= 2) {
    const tense = entry.emotions.some((e) => TENSE_EMOTIONS.includes(e));
    return sendPushToUser(uid, {
      title: 'Be gentle with yourself 💜',
      body: tense
        ? 'It sounds like a tense moment. Try a 1-minute 4-7-8 breath with us.'
        : 'Rough day? A short grounding exercise can help you reset.',
      data: { url: `/exercise/${tense ? '478-breathing' : 'grounding-54321'}`, type: 'low-mood-support' },
    });
  }

  const today = toDateKey();
  const days = new Set(previous.map((e) => e.dateKey));
  const firstToday = !days.has(today);
  const sixDaysBefore = [1, 2, 3, 4, 5, 6].every((n) => days.has(toDateKey(addDays(new Date(), -n))));
  if (firstToday && sixDaysBefore) {
    return sendPushToUser(uid, {
      title: '7-day streak! 🔥',
      body: 'You checked in every day this week. That consistency matters.',
      data: { url: '/insights' },
    });
  }
  return Promise.resolve(0);
}
