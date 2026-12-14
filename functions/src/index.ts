import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { logger, setGlobalOptions } from 'firebase-functions';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { sendExpoPush, type PushMessage } from './expoPush';
import { localParts } from './time';

initializeApp();
setGlobalOptions({ region: 'us-central1', maxInstances: 10 });
const db = getFirestore();

const REMINDER_MESSAGES = [
  { title: 'How was your day? 🌤️', body: 'Take 20 seconds to check in with yourself.' },
  { title: 'Time for a mood check-in 💜', body: 'Noticing how you feel is the first step.' },
  { title: 'A quick pause 🌿', body: 'How are you feeling right now? Log it in Serene.' },
];

const tokensOf = (data: FirebaseFirestore.DocumentData | undefined): string[] =>
  Array.isArray(data?.expoPushTokens) ? data!.expoPushTokens : [];

/**
 * 1) Scheduled remote push — runs at the top of every hour (UTC). For each user with reminders
 *    on, if it is their chosen local hour and they haven't logged today, send a reminder.
 */
export const dailyMoodReminder = onSchedule({ schedule: '0 * * * *', timeZone: 'Etc/UTC' }, async () => {
  const users = await db.collection('users').where('reminderEnabled', '==', true).get();
  let notified = 0;

  await Promise.all(
    users.docs.map(async (doc) => {
      const u = doc.data();
      const tokens = tokensOf(u);
      if (!tokens.length) return;
      const { hour, dateKey } = localParts(u.timezone ?? 'UTC');
      if (hour !== (u.reminderHour ?? 20) || u.lastReminderDateKey === dateKey) return;

      const loggedToday = await doc.ref.collection('entries').where('dateKey', '==', dateKey).limit(1).get();
      if (!loggedToday.empty) return;

      const msg = REMINDER_MESSAGES[new Date().getUTCDate() % REMINDER_MESSAGES.length];
      notified += await sendExpoPush(
        doc.id,
        tokens.map((to): PushMessage => ({ to, ...msg, data: { url: '/entry/new', type: 'daily-reminder' } })),
      );
      await doc.ref.update({ lastReminderDateKey: dateKey });
    }),
  );
  logger.info(`dailyMoodReminder: checked ${users.size} users, sent ${notified} pushes`);
});

/**
 * 2) Event-driven remote push — when a user logs a low mood (1 or 2), immediately follow up
 *    with a gentle nudge toward a calming exercise. Also celebrates streak milestones.
 */
export const onMoodEntryCreated = onDocumentCreated('users/{uid}/entries/{entryId}', async (event) => {
  const entry = event.data?.data();
  if (!entry) return;
  const { uid } = event.params;
  const userSnap = await db.doc(`users/${uid}`).get();
  const tokens = tokensOf(userSnap.data());
  if (!tokens.length) return;

  if (entry.mood <= 2) {
    const anxious = (entry.emotions ?? []).some((e: string) => ['Anxious', 'Stressed', 'Overwhelmed'].includes(e));
    const exercise = anxious ? '478-breathing' : 'grounding-54321';
    await sendExpoPush(
      uid,
      tokens.map((to) => ({
        to,
        title: 'Be gentle with yourself 💜',
        body: anxious
          ? 'It sounds like a tense moment. Try a 1-minute 4-7-8 breath with us.'
          : "Rough day? A short grounding exercise can help you reset.",
        data: { url: `/exercise/${exercise}`, type: 'low-mood-support' },
      })),
    );
    return;
  }

  // Streak milestone: count distinct days logged in the last 7 days
  const since = new Date(Date.now() - 7 * 86_400_000);
  const recent = await db.collection(`users/${uid}/entries`).where('createdAt', '>=', since).get();
  const days = new Set(recent.docs.map((d) => d.get('dateKey'))).size;
  const isFirstToday = recent.docs.filter((d) => d.get('dateKey') === entry.dateKey).length === 1;
  if (days === 7 && isFirstToday) {
    await sendExpoPush(
      uid,
      tokens.map((to) => ({ to, title: '7-day streak! 🔥', body: 'You checked in every day this week. That consistency matters.', data: { url: '/insights' } })),
    );
  }
});

/** 3) Callable — lets the signed-in user trigger a test push from Settings (demo-friendly). */
export const sendTestPush = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  const uid = request.auth.uid;
  const snap = await db.doc(`users/${uid}`).get();
  const tokens = tokensOf(snap.data());
  const sent = await sendExpoPush(
    uid,
    tokens.map((to) => ({ to, title: 'Hello from Serene 👋', body: 'Remote push notifications are working.', data: { url: '/calm' } })),
  );
  return { sent };
});
