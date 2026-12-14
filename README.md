# Serene: Mental Health & Mood Journal

Serene is a cross-platform mobile app (Android and iOS) that helps people **log their daily mood**, **track the triggers** behind it, and **calm down with guided exercises**. Charts show how mood changes over time and which triggers tend to come with low days. Remote push notifications remind users to check in and follow up after a hard moment.

> Serene is a self-care tool, not a medical device or a substitute for professional help.

Built with **Expo SDK 58 (React Native 0.88, TypeScript)**, **Expo Router**, **Firebase Authentication**, **Cloud Firestore**, the **Expo Push Service** (FCM on Android, APNs on iOS) and a scheduled **GitHub Actions** job for the daily reminder.

The Firebase project runs on the free **Spark** plan, so there are no Cloud Functions: event pushes are sent by the app itself and the daily reminder by GitHub Actions. See [Push without Cloud Functions](#push-without-cloud-functions).

---

## Table of contents

1. [Features](#features)
2. [How each course requirement is met](#how-each-course-requirement-is-met)
3. [Architecture](#architecture)
4. [Data model and security rules](#data-model-and-security-rules)
5. [Project structure](#project-structure)
6. [Setup checklist (step by step)](#setup-checklist-step-by-step)
7. [Running locally](#running-locally)
8. [Testing](#testing)
9. [Demo script for the presentation](#demo-script-for-the-presentation)

---

## Features

| Area | What the user can do |
|---|---|
| **Account** | Sign up, sign in, reset password, stay signed in across restarts, sign out. |
| **Mood check-in** | Pick a mood from 1 to 5 (😞 to 😄), tag emotions, tag triggers, write a note, attach a photo from the camera or library. |
| **Triggers** | 12 built-in triggers (Work, Sleep, Family, Money…) plus custom ones that sync with the account. |
| **Journal** | Full history with search (note, trigger or emotion) and a mood filter. View, edit and delete entries. |
| **Insights** | Mood trend line chart (7, 14 or 30 days), current and longest streak, mood distribution, most frequent triggers, triggers linked to low moods, calm-practice minutes. |
| **Calm** | Box breathing, 4-7-8 breathing (animated circle and **haptic cues** for each phase), 5-4-3-2-1 grounding, mini body scan. Finished sessions are logged. |
| **Smart suggestions** | After a low mood, the home screen and a push notification suggest a matching exercise. |
| **Reminders** | Daily check-in reminder at a chosen local hour. It is sent from the server **only if the user hasn't logged that day**. |
| **Privacy** | Optional **biometric app lock** (Face ID, fingerprint or device passcode). It locks on launch and after 30 s in the background. |
| **Appearance** | Light, dark or system theme. The choice is saved on the device. |

## How each course requirement is met

| Requirement | Implementation | Where |
|---|---|---|
| **Authentication** | Firebase Auth (email and password) with sign up, sign in, password reset and a session kept in AsyncStorage. | `src/context/AuthContext.tsx`, `src/app/(auth)/*`, `src/lib/firebase.ts` |
| **Authorization** | (1) **Firestore Security Rules**: a user can only read and write `/users/{theirUid}/**`, and every write is checked for shape, types and size; server-only fields are protected. (2) **Navigation guards**: journal routes exist only for signed-in users (`Stack.Protected`). (3) The reminder job uses a service-account key kept in GitHub secrets, never in the app. There are **6 automated rules tests**. | `firestore.rules`, `rules-tests/rules.test.mjs`, `src/app/_layout.tsx` |
| **Backend + database** | Cloud Firestore (realtime listeners, server timestamps, security rules) and a Node 22 job using the **Firebase Admin SDK**, run hourly by GitHub Actions. | `src/services/*`, `scripts/daily-reminder/*`, `.github/workflows/daily-reminder.yml` |
| **Remote push notifications** | The device registers an **Expo push token**, which is saved on the user's Firestore profile. Pushes go through the **Expo Push API**, which relays them to FCM and APNs: **(a)** the **daily reminder**, sent by `scripts/daily-reminder` (GitHub Actions, every hour), which respects each user's time zone and chosen hour and skips users who already logged; **(b)** a **supportive push after a low mood**, with a deep link to an exercise, and a 7-day-streak celebration, sent by the app right after the entry is saved; **(c)** the **"Send me a test push"** button. Tapping a notification deep-links into the app. Dead tokens are cleaned up automatically. | `src/hooks/usePushNotifications.ts`, `src/services/push.ts`, `scripts/daily-reminder/index.mjs` |
| **Device features** (more than one) | **Haptics** (`expo-haptics`) pace the breathing exercises and confirm actions. **Camera and photo library** (`expo-image-picker` and `expo-image-manipulator`) attach a photo to an entry. **Biometrics** (`expo-local-authentication`) power the app lock. **Notifications** are a device feature as well. | `src/hooks/useBreathingExercise.ts`, `src/hooks/usePhotoAttachment.ts`, `src/context/AppLockContext.tsx` |
| **Development build + Firebase App Distribution** | `expo-dev-client` and EAS profiles `development` and `preview` (APK). See the [checklist](#setup-checklist-step-by-step), steps 6 and 7. | `eas.json`, `app.config.ts` |
| **Context API + custom hooks** | **4 contexts**: `AuthContext`, `JournalContext` (one shared realtime listener for all screens), `ThemeContext`, `AppLockContext`. Each has its own hook (`useAuth`, `useJournal`, `useTheme`, `useAppLock`). **5 more custom hooks**: `useMoodStats`, `usePushNotifications`, `useBreathingExercise`, `usePhotoAttachment`, `useTriggers`. | `src/context/*`, `src/hooks/*` |
| **Bonus features** | 📊 Mood charts and statistics (custom SVG charts, streaks, trigger correlation). 🌙 Dark mode (system, light or dark). 🔒 Biometric lock. 📶 Offline-friendly writes (Firestore applies writes locally and syncs later, so entries show instantly). 🧪 Security-rules test suite. ⏰ Time-zone-aware server reminders. | `src/app/(tabs)/insights.tsx`, `src/components/MoodChart.tsx`, `src/context/ThemeContext.tsx` |
| **README** | This file. | |

## Architecture

```mermaid
flowchart LR
  subgraph Device["📱 Expo app (React Native + TypeScript)"]
    UI["Screens (Expo Router)<br/>(auth) · (tabs) · entry · exercise"]
    CTX["Context providers<br/>Auth · Journal · Theme · AppLock"]
    HOOKS["Custom hooks<br/>useMoodStats · usePushNotifications<br/>useBreathingExercise · usePhotoAttachment · useTriggers"]
    SVC["Services<br/>users.ts · entries.ts · push.ts"]
    DEV["Device APIs<br/>Haptics · Camera · Biometrics · Notifications"]
    UI --> CTX --> SVC
    UI --> HOOKS --> DEV
  end

  subgraph Firebase["☁️ Firebase"]
    AUTH["Firebase Auth"]
    FS[("Cloud Firestore<br/>+ Security Rules")]
  end

  GHA["GitHub Actions (hourly cron)<br/>scripts/daily-reminder<br/>firebase-admin"]

  EXPO["Expo Push Service"] --> FCM["FCM / APNs"] --> Device

  SVC -- "sign in / ID token" --> AUTH
  SVC -- "realtime reads & writes" --> FS
  HOOKS -- "save Expo push token" --> FS
  SVC -- "POST /push/send<br/>(low mood, streak, test)" --> EXPO
  GHA -- "read users, tokens, entries" --> FS
  GHA -- "POST /push/send<br/>(daily reminder)" --> EXPO
```

**Layers**

- **Screens** (`src/app`) are file-based routes. They only render and call hooks.
- **Contexts** (`src/context`) hold app-wide state. `JournalContext` opens **one** realtime Firestore listener and shares it, so Today, Journal and Insights stay in sync without extra reads.
- **Custom hooks** (`src/hooks`) contain reusable logic: computing stats, the breathing timer with haptics, camera handling, push registration.
- **Services** (`src/services`) are the only files that talk to Firestore and the Expo Push API, which keeps the backend easy to replace or mock.
- **Daily-reminder job** (`scripts/daily-reminder`) is the only code with admin rights. It runs on GitHub Actions with a service-account key stored as a GitHub secret.

**Push flow**

1. After sign-in, `usePushNotifications` asks for permission, gets an Expo push token (using the EAS `projectId`) and saves it to `users/{uid}.expoPushTokens` with `arrayUnion`.
2. Every hour, GitHub Actions runs `scripts/daily-reminder`. It finds users whose local hour (computed from their saved IANA time zone) is `reminderHour` or up to 2 hours later (GitHub can start scheduled runs late), checks whether they have an entry for today, and if not sends a push. `lastReminderDateKey` stops duplicates.
3. When an entry with mood ≤ 2 is saved, `JournalContext` calls `sendEntryFollowUp` (`src/services/push.ts`), which sends a supportive push to the user's devices. Its `data.url` (for example `/exercise/478-breathing`) is opened by the app when the notification is tapped.

### Push without Cloud Functions

The project stays on Firebase's free Spark plan, which can't deploy Cloud Functions. So:

| Push | Sent by | When |
|---|---|---|
| Daily reminder | GitHub Actions → `scripts/daily-reminder/index.mjs` (firebase-admin + Expo Push API) | Every hour at minute 5 (UTC), for users at their chosen local hour who haven't logged today |
| Low-mood support, 7-day streak | The app, `src/services/push.ts` | Right after the entry is saved (needs a network connection) |
| Test push | The app, Settings → **Send me a test push** | On tap |

Trade-offs: GitHub's scheduled runs can start a few minutes late, so the reminder may arrive a little after the hour. A follow-up push is sent only once the entry has reached Firestore, so an entry saved offline gets its push when the phone is back online. The Expo push token only lets someone send notifications to that device, and it is readable only by its owner under the security rules.

## Data model and security rules

```
users/{uid}
  displayName, email, reminderEnabled, reminderHour (0-23), timezone (IANA),
  customTriggers[], expoPushTokens[], createdAt, lastReminderDateKey (server only)
  ├── entries/{entryId}
  │     mood (1-5), emotions[], triggers[], note, photoBase64?, dateKey (YYYY-MM-DD), createdAt
  └── sessions/{sessionId}
        exerciseId, durationSec, completedAt
```

Photos are resized to 720 px and compressed to a small JPEG stored in the entry document. This avoids Cloud Storage and stays far below Firestore's 1 MiB document limit.

Rules summary (`firestore.rules`):

- Only the owner (`request.auth.uid == uid`) can read or write a profile and its subcollections. Everything else is denied.
- The profile `email` must match the auth token and can't be changed. `createdAt` is fixed. `lastReminderDateKey` can only be written by the Admin SDK (the reminder job).
- Entries are validated: mood is an int from 1 to 5, lists have size limits, the note is at most 4,000 characters, the photo is under 900 KB, `dateKey` matches a date format, and `createdAt` must equal the server time. Unknown fields are rejected.
- Exercise sessions are append-only.

## Project structure

```
├── app.config.ts            Expo config (plugins, permissions, EAS projectId from env)
├── eas.json                 EAS build profiles: development / preview / production
├── firebase.json            Firebase CLI config (rules, emulators)
├── firestore.rules          Security rules (authorization)
├── firestore.indexes.json
├── .github/workflows/
│   └── daily-reminder.yml   Hourly cron that runs the reminder job
├── scripts/daily-reminder/  Reminder job (Node 22, firebase-admin, Expo Push API)
├── rules-tests/             Security-rules tests (Firestore emulator)
└── src/
    ├── app/                 Routes (Expo Router)
    │   ├── _layout.tsx      Providers + auth-guarded stack + lock overlay
    │   ├── (auth)/          sign-in, sign-up
    │   ├── (tabs)/          index (Today), history, insights, calm, settings
    │   ├── entry/           new (modal), [id] (view / edit / delete)
    │   └── exercise/[id]    breathing & guided-step player
    ├── components/          UI kit, MoodPicker, EntryForm, EntryCard, MoodChart, LockScreen
    ├── constants/           moods, triggers, exercises, theme palettes
    ├── context/             Auth, Journal, Theme, AppLock providers + hooks
    ├── hooks/               useMoodStats, usePushNotifications, useBreathingExercise, …
    ├── lib/                 firebase init, date helpers
    ├── services/            Firestore access, Expo push sending
    └── types.ts
```

---

## Setup checklist (step by step)

These steps need your own accounts, so they can't be done for you. Do them in order and tick them off.

### 1. Tools
- [ ] Install Node 22 LTS and Git.
- [ ] `npm i -g firebase-tools eas-cli` (or use `npx firebase-tools …` and `npx eas-cli@latest …`).
- [ ] Create a free account on [expo.dev](https://expo.dev).
- [ ] Install dependencies: `npm install` in the project root.

### 2. Firebase project
- [ ] In the [Firebase console](https://console.firebase.google.com), **create a project** (for example `serene-mood-journal`).
- [ ] **Authentication → Sign-in method → enable Email/Password.**
- [ ] **Firestore Database → Create database** (production mode, pick a region close to you).
- [ ] Stay on the free **Spark** plan. No Blaze upgrade is needed: there are no Cloud Functions.
- [ ] **Project settings → Your apps → Add app → Web (`</>`)**. Copy the config values into a new `.env` file (`cp .env.example .env`).
- [ ] **Project settings → Your apps → Add app → Android**, package name `com.serene.moodjournal` (or whatever you set in `EXPO_PUBLIC_BUNDLE_ID`). Download **`google-services.json`** into the project root. It is git-ignored.
- [ ] `cp .firebaserc.example .firebaserc` and put your project id in it (or run `firebase use --add`).

### 3. Deploy the backend
- [ ] `firebase login`
- [ ] `firebase deploy --only firestore:rules,firestore:indexes`
- [ ] There is nothing else to deploy on Firebase. The daily reminder runs on GitHub Actions (step 8).

### 4. EAS project and push credentials
- [ ] `eas login`, then `eas init`. Copy the printed **project ID** into `.env` as `EAS_PROJECT_ID`.
- [ ] **Android push (FCM v1):** Firebase console → Project settings → **Service accounts → Generate new private key**. Then run `eas credentials` → Android → *development* → **Google Service Account → Manage your Google Service Account Key for Push Notifications (FCM V1)** → upload that JSON file. Don't commit this file.
- [ ] iOS push (only if you build for iOS) needs an Apple Developer account. `eas build` sets up the push key for you.

### 5. Environment variables on EAS
`.env` and `google-services.json` are not uploaded to the build servers, so add them to EAS:
- [ ] On expo.dev → your project → **Environment variables**, add every `EXPO_PUBLIC_*` variable and `EAS_PROJECT_ID` from `.env` for the **development** and **preview** environments.
- [ ] Upload `google-services.json` as a file variable:
  ```bash
  eas env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json \
    --environment development --environment preview --visibility secret
  ```

### 6. Development build
- [ ] `npm run build:dev:android` (runs `eas build --profile development --platform android`). The result is an installable **APK**.
- [ ] Optional, recommended for the teacher: `npm run build:preview:android`. A *preview* APK has the JavaScript bundled in, so it **runs without your laptop**. A development build needs a running `npx expo start` dev server to load the app.
- [ ] Install it on your phone, run `npm start`, and test sign-up, an entry, a photo, a breathing exercise, the biometric lock and **Settings → Send me a test push**.

### 7. Firebase App Distribution: invite the teacher
- [ ] Firebase console → **Release & Monitor → App Distribution** → select the Android app → **Get started**.
- [ ] Drag in the APK from step 6 (download it from the EAS build page).
- [ ] Under **Testers**, add **`morgueye@daust.org`** (or make a group, for example `teachers`), write release notes and click **Distribute**.
- [ ] Or from the CLI (the Firebase Android App ID is in Project settings → Your apps and looks like `1:123:android:abc`):
  ```bash
  firebase appdistribution:distribute ./serene-dev.apk \
    --app <FIREBASE_ANDROID_APP_ID> \
    --testers "morgueye@daust.org" \
    --release-notes "Serene – development build for the mobile dev final project"
  ```
- [ ] Upload **both** the development build (required) and the preview build (so it works without a dev server). Say in the release notes which is which.

### 8. GitHub
- [ ] Create a GitHub repository and push:
  ```bash
  git init && git add . && git commit -m "Serene mood journal"
  git branch -M main
  git remote add origin https://github.com/<you>/serene-mood-journal.git
  git push -u origin main
  ```
- [ ] Check that **`.env`, `google-services.json` and service-account keys are NOT in the repo** (they're in `.gitignore`).
- [ ] **Daily reminder secret:** GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**. Name: `FIREBASE_SERVICE_ACCOUNT`. Value: the **whole content** of the service-account JSON file from step 4 (Firebase console → Project settings → Service accounts → Generate new private key).
- [ ] Optional: if you turn on *Enhanced push security* in Expo, add an `EXPO_ACCESS_TOKEN` secret too.
- [ ] Test it: **Actions → Daily mood reminder → Run workflow**, tick *dry run* first, then run it for real. After that it runs by itself every hour.
- [ ] GitHub turns off scheduled workflows after 60 days without commits on a public repo. Push a commit or re-enable it in the Actions tab if that happens.
- [ ] Submit the repo link before **Tuesday 23:59**.

---

## Running locally

```bash
npm install
cp .env.example .env              # fill in Firebase + EAS values
npm start                         # Metro for the dev client (scan the QR with the dev build)
npm run typecheck                 # TypeScript
```

Native modules (biometrics, image manipulation) and remote push **don't run in Expo Go**. Use the development build from step 6. Push notifications also need a **physical device**.

Daily reminder locally (reads the real Firestore, sends nothing):

```powershell
cd scripts/daily-reminder
npm install
$env:FIREBASE_SERVICE_ACCOUNT = Get-Content path\to\service-account.json -Raw
npm run dry-run
```

## Testing

- **Type checking:** `npm run typecheck` (app). **Lint:** `npm run lint`.
- **Security rules:** `cd rules-tests && npm install && npm test`. This starts the Firestore emulator (Java 21+ required) and runs 6 tests covering owner-only access, cross-user denial, field validation, immutable fields and append-only sessions.

## Demo script for the presentation

1. **Sign up** as a new user. Show the profile document in the Firestore console.
2. **Log a mood** (😕 Low), pick *Anxious*, tag *Work* and *Sleep*, write a note, **take a photo** with the camera, save.
3. Within seconds a **remote push** arrives ("Be gentle with yourself 💜"). Tap it and the app opens the 4-7-8 breathing exercise.
4. Do the breathing exercise and point out the **haptic pulse** at each phase change and the animated circle.
5. Open **Insights**: trend chart, streaks, trigger frequency, low-mood triggers.
6. **Settings**: switch **dark mode**, set the reminder hour, tap **Send me a test push**, turn on the **biometric lock**, send the app to the background for 30 s and reopen it.
7. Show the **authorization**: run the rules tests, or try to read another user's document in the Rules Playground (denied).
8. Walk through the architecture diagram, the contexts and custom hooks.

---

### Crisis resources
If you or someone you know is in crisis, contact local emergency services or a crisis line in your country.
