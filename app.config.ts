import type { ExpoConfig, ConfigContext } from 'expo/config';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('fs') as { existsSync: (p: string) => boolean };

// google-services.json is git-ignored. Locally it sits in the project root; on EAS it is
// provided as a file environment variable named GOOGLE_SERVICES_JSON.
const googleServicesFile =
  process.env.GOOGLE_SERVICES_JSON ?? (fs.existsSync('./google-services.json') ? './google-services.json' : undefined);

/**
 * Dynamic Expo config. Secrets/IDs come from environment variables (.env or EAS env)
 * so nothing sensitive is committed. See README → "Setup checklist".
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Serene – Mood Journal',
  slug: 'serene-mood-journal',
  owner: 'babacardominique',
  scheme: 'serene',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: false,
    bundleIdentifier: process.env.EXPO_PUBLIC_BUNDLE_ID ?? 'com.serene.moodjournal',
    infoPlist: {
      NSCameraUsageDescription: 'Attach a photo to your journal entry.',
      NSPhotoLibraryUsageDescription: 'Attach a photo from your library to a journal entry.',
      NSFaceIDUsageDescription: 'Lock your journal with Face ID.',
    },
  },
  android: {
    package: process.env.EXPO_PUBLIC_BUNDLE_ID ?? 'com.serene.moodjournal',
    adaptiveIcon: {
      backgroundColor: '#E8E4FF',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    // Required for FCM-backed Expo push on Android. Download from Firebase console.
    googleServicesFile,
    permissions: ['CAMERA', 'USE_BIOMETRIC', 'USE_FINGERPRINT', 'VIBRATE', 'POST_NOTIFICATIONS'],
  },
  web: { favicon: './assets/favicon.png' },
  plugins: [
    'expo-router',
    'expo-dev-client',
    'expo-font',
    [
      'expo-splash-screen',
      { image: './assets/splash-icon.png', imageWidth: 180, backgroundColor: '#F6F4FF', dark: { backgroundColor: '#14121F' } },
    ],
    ['expo-notifications', { color: '#7C6CF2' }],
    ['expo-image-picker', { cameraPermission: 'Attach a photo to your journal entry.' }],
    ['expo-local-authentication', { faceIDPermission: 'Lock your journal with Face ID.' }],
  ],
  experiments: { typedRoutes: true },
  extra: {
    // Not a secret: the ID is public. The fallback makes EAS builds work even without the env var.
    eas: { projectId: process.env.EAS_PROJECT_ID ?? '09e3ea64-1f0d-4f21-bc72-6d990f332eb2' },
  },
});
