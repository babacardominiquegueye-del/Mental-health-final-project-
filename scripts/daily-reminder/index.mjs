// Daily mood reminder, run every hour by GitHub Actions (.github/workflows/daily-reminder.yml).
//
// It replaces a scheduled Cloud Function so the Firebase project can stay on the free Spark plan.
// For each user with reminders on, when it is their chosen local hour and they haven't logged a
// mood today, it sends a push through the Expo Push API and records the day so it is sent once.
//
// Env:
//   FIREBASE_SERVICE_ACCOUNT  JSON of a Firebase service-account key (GitHub secret)
//   EXPO_ACCESS_TOKEN         optional, only if "Enhanced push security" is on in Expo
// Flags:
//   --dry-run                 log what would be sent, send nothing, write nothing

import { cert, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const DRY_RUN = process.argv.includes('--dry-run');
// GitHub may start scheduled runs late or skip one, so a reminder may still go out up to
// this many hours after the chosen hour. lastReminderDateKey keeps it to one per day.
const LATE_WINDOW_HOURS = 2;
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

const MESSAGES = [
  { title: 'How was your day? 🌤️', body: 'Take 20 seconds to check in with yourself.' },
  { title: 'Time for a mood check-in 💜', body: 'Noticing how you feel is the first step.' },
  { title: 'A quick pause 🌿', body: 'How are you feeling right now? Log it in Serene.' },
];

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) {
  console.error('FIREBASE_SERVICE_ACCOUNT is not set.');
  process.exit(1);
}
initializeApp({ credential: cert(JSON.parse(raw)) });
const db = getFirestore();

/** Local hour (0-23) and YYYY-MM-DD for now in an IANA time zone (UTC if invalid). */
function localParts(timeZone) {
  let tz = timeZone || 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
  } catch {
    tz = 'UTC';
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (t) => parts.find((p) => p.type === t)?.value ?? '00';
  return { hour: Number(get('hour')) % 24, dateKey: `${get('year')}-${get('month')}-${get('day')}` };
}

const isExpoToken = (t) => typeof t === 'string' && /^Expo(nent)?PushToken\[.+\]$/.test(t);

async function sendPush(userRef, tokens, content) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (process.env.EXPO_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
  const messages = tokens.map((to) => ({ to, sound: 'default', channelId: 'default', ...content }));
  const res = await fetch(EXPO_PUSH_URL, { method: 'POST', headers, body: JSON.stringify(messages) });
  if (!res.ok) throw new Error(`Expo push HTTP ${res.status}: ${await res.text()}`);
  const { data } = await res.json();
  const dead = [];
  let sent = 0;
  data.forEach((ticket, i) => {
    if (ticket.status === 'ok') sent++;
    else if (ticket.details?.error === 'DeviceNotRegistered') dead.push(tokens[i]);
    else console.warn('Ticket error:', ticket.message);
  });
  if (dead.length) await userRef.update({ expoPushTokens: FieldValue.arrayRemove(...dead) });
  return sent;
}

const users = await db.collection('users').where('reminderEnabled', '==', true).get();
let notified = 0;
let failures = 0;

for (const doc of users.docs) {
  const u = doc.data();
  const tokens = (u.expoPushTokens ?? []).filter(isExpoToken);
  if (!tokens.length) continue;

  const { hour, dateKey } = localParts(u.timezone);
  const target = u.reminderHour ?? 20;
  const late = (hour - target + 24) % 24;
  if (late > LATE_WINDOW_HOURS || u.lastReminderDateKey === dateKey) continue;

  const logged = await doc.ref.collection('entries').where('dateKey', '==', dateKey).limit(1).get();
  if (!logged.empty) continue;

  const msg = MESSAGES[new Date().getUTCDate() % MESSAGES.length];
  if (DRY_RUN) {
    console.log(`[dry-run] would remind ${doc.id} (${tokens.length} device(s))`);
    continue;
  }
  try {
    notified += await sendPush(doc.ref, tokens, { ...msg, data: { url: '/entry/new', type: 'daily-reminder' } });
    await doc.ref.update({ lastReminderDateKey: dateKey });
  } catch (e) {
    failures++;
    console.error(`Reminder for ${doc.id} failed:`, e.message);
  }
}

console.log(`Checked ${users.size} user(s) with reminders on, sent ${notified} push(es), ${failures} failure(s).`);
if (failures) process.exitCode = 1;
