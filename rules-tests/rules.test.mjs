// Security-rules tests: run with `npm test` (starts the Firestore emulator automatically).
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { addDoc, collection, doc, getDoc, serverTimestamp, setDoc, updateDoc, deleteDoc, arrayUnion } from 'firebase/firestore';

let env;
const profile = (email) => ({
  displayName: 'Alice', email, reminderEnabled: true, reminderHour: 20, timezone: 'Africa/Dakar',
  customTriggers: [], expoPushTokens: [], createdAt: serverTimestamp(),
});
const entry = (over = {}) => ({
  mood: 4, emotions: ['Calm'], triggers: ['Work'], note: 'ok day', photoBase64: null,
  dateKey: '2026-12-14', createdAt: serverTimestamp(), ...over,
});

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-serene',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
after(() => env.cleanup());
beforeEach(() => env.clearFirestore());

const alice = () => env.authenticatedContext('alice', { email: 'alice@example.com' }).firestore();
const bob = () => env.authenticatedContext('bob', { email: 'bob@example.com' }).firestore();
const anon = () => env.unauthenticatedContext().firestore();

async function seedAlice() {
  await assertSucceeds(setDoc(doc(alice(), 'users/alice'), profile('alice@example.com')));
}

test('owner can create own profile; others and anonymous cannot', async () => {
  await assertFails(setDoc(doc(anon(), 'users/alice'), profile('alice@example.com')));
  await assertFails(setDoc(doc(bob(), 'users/alice'), profile('bob@example.com')));
  await assertFails(setDoc(doc(alice(), 'users/alice'), profile('someone@else.com'))); // email must match token
  await seedAlice();
});

test('profile is private to its owner', async () => {
  await seedAlice();
  await assertSucceeds(getDoc(doc(alice(), 'users/alice')));
  await assertFails(getDoc(doc(bob(), 'users/alice')));
  await assertFails(getDoc(doc(anon(), 'users/alice')));
});

test('owner can update settings and push tokens but not email or server fields', async () => {
  await seedAlice();
  const ref = doc(alice(), 'users/alice');
  await assertSucceeds(updateDoc(ref, { reminderHour: 8, timezone: 'Europe/Paris' }));
  await assertSucceeds(updateDoc(ref, { expoPushTokens: arrayUnion('ExponentPushToken[abc]') }));
  await assertFails(updateDoc(ref, { email: 'evil@example.com' }));
  await assertFails(updateDoc(ref, { reminderHour: 30 }));
  await assertFails(updateDoc(ref, { lastReminderDateKey: '2026-12-14' }));
  await assertFails(updateDoc(ref, { isAdmin: true }));
  await assertFails(updateDoc(doc(bob(), 'users/alice'), { reminderHour: 9 }));
});

test('entries: owner CRUD, validation, no cross-user access', async () => {
  await seedAlice();
  const col = collection(alice(), 'users/alice/entries');
  const ref = await assertSucceeds(addDoc(col, entry()));
  await assertSucceeds(getDoc(doc(alice(), ref.path)));
  await assertSucceeds(updateDoc(doc(alice(), ref.path), { note: 'edited', mood: 3 }));

  await assertFails(getDoc(doc(bob(), ref.path)));
  await assertFails(updateDoc(doc(bob(), ref.path), { note: 'hacked' }));
  await assertFails(addDoc(collection(bob(), 'users/alice/entries'), entry()));

  await assertFails(addDoc(col, entry({ mood: 9 })));
  await assertFails(addDoc(col, entry({ mood: '5' })));
  await assertFails(addDoc(col, entry({ extra: true })));
  await assertFails(addDoc(col, entry({ createdAt: new Date('2020-01-01') })));
  await assertFails(addDoc(col, entry({ dateKey: 'yesterday' })));
  await assertFails(updateDoc(doc(alice(), ref.path), { dateKey: '2026-01-01' }));

  await assertFails(deleteDoc(doc(bob(), ref.path)));
  await assertSucceeds(deleteDoc(doc(alice(), ref.path)));
});

test('exercise sessions are append-only for the owner', async () => {
  await seedAlice();
  const col = collection(alice(), 'users/alice/sessions');
  const ref = await assertSucceeds(addDoc(col, { exerciseId: 'box-breathing', durationSec: 64, completedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(alice(), ref.path), { durationSec: 9999 }));
  await assertFails(addDoc(collection(bob(), 'users/alice/sessions'), { exerciseId: 'x', durationSec: 1, completedAt: serverTimestamp() }));
});

test('everything outside /users is denied', async () => {
  await assertFails(setDoc(doc(alice(), 'admin/config'), { a: 1 }));
  await assertFails(getDoc(doc(alice(), 'admin/config')));
});
