import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: 'default' | null;
  channelId?: string;
}

interface Ticket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

export const isExpoToken = (t: unknown): t is string =>
  typeof t === 'string' && /^Expo(nent)?PushToken\[.+\]$/.test(t);

/**
 * Sends notifications through the Expo Push Service (which relays to FCM on Android and
 * APNs on iOS). Tokens Expo reports as DeviceNotRegistered are removed from the user doc.
 */
export async function sendExpoPush(uid: string, messages: PushMessage[]): Promise<number> {
  const valid = messages.filter((m) => isExpoToken(m.to)).map((m) => ({ sound: 'default', channelId: 'default', ...m }));
  if (!valid.length) return 0;

  let sent = 0;
  for (let i = 0; i < valid.length; i += 100) {
    const chunk = valid.slice(i, i + 100);
    const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
    // Optional: enable "Enhanced push security" in Expo and set EXPO_ACCESS_TOKEN as a secret.
    if (process.env.EXPO_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;

    const res = await fetch(EXPO_PUSH_URL, { method: 'POST', headers, body: JSON.stringify(chunk) });
    if (!res.ok) {
      logger.error('Expo push HTTP error', res.status, await res.text());
      continue;
    }
    const { data } = (await res.json()) as { data: Ticket[] };
    const dead: string[] = [];
    data.forEach((ticket, idx) => {
      if (ticket.status === 'ok') sent++;
      else {
        logger.warn('Expo push ticket error', ticket);
        if (ticket.details?.error === 'DeviceNotRegistered') dead.push(chunk[idx].to);
      }
    });
    if (dead.length) {
      await getFirestore().doc(`users/${uid}`).update({ expoPushTokens: FieldValue.arrayRemove(...dead) });
    }
  }
  return sent;
}
