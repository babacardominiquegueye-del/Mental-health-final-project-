import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

interface AppLockContextValue {
  /** Whether the user turned the biometric lock on */
  enabled: boolean;
  /** Whether the device has biometrics (or a passcode) enrolled */
  available: boolean;
  locked: boolean;
  /** false until the stored lock preference has been read; render nothing sensitive before that */
  ready: boolean;
  setEnabled: (v: boolean) => Promise<boolean>;
  unlock: () => Promise<boolean>;
}

const STORAGE_KEY = 'serene.appLockEnabled';
/** Re-lock if the app was in the background longer than this */
const RELOCK_AFTER_MS = 30_000;

const AppLockContext = createContext<AppLockContextValue | null>(null);

export function AppLockProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabledState] = useState(false);
  const [available, setAvailable] = useState(false);
  const [locked, setLocked] = useState(false);
  const [ready, setReady] = useState(Platform.OS === 'web');
  const backgroundedAt = useRef<number | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    (async () => {
      // Read the preference first and on its own, so a biometrics API failure can't skip the lock.
      const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
      if (stored === 'true') {
        setEnabledState(true);
        setLocked(true); // lock on cold start
      }
      setReady(true);
      const [hasHw, enrolled] = await Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
      ]);
      setAvailable(hasHw && enrolled);
    })().catch(() => setReady(true));
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') backgroundedAt.current = Date.now();
      if (state === 'active' && enabled && backgroundedAt.current) {
        if (Date.now() - backgroundedAt.current > RELOCK_AFTER_MS) setLocked(true);
        backgroundedAt.current = null;
      }
    });
    return () => sub.remove();
  }, [enabled]);

  const unlock = useCallback(async () => {
    const res = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock your journal',
      fallbackLabel: 'Use passcode',
    });
    if (res.success) setLocked(false);
    return res.success;
  }, []);

  const setEnabled = useCallback(async (v: boolean) => {
    if (v) {
      // Confirm the user can actually authenticate before turning the lock on.
      const res = await LocalAuthentication.authenticateAsync({ promptMessage: 'Confirm to enable app lock' });
      if (!res.success) return false;
    }
    await AsyncStorage.setItem(STORAGE_KEY, String(v));
    setEnabledState(v);
    return true;
  }, []);

  const value = useMemo(
    () => ({ enabled, available, locked, ready, setEnabled, unlock }),
    [enabled, available, locked, ready, setEnabled, unlock],
  );
  return <AppLockContext.Provider value={value}>{children}</AppLockContext.Provider>;
}

/** Custom hook: biometric app-lock state and actions */
export function useAppLock(): AppLockContextValue {
  const ctx = useContext(AppLockContext);
  if (!ctx) throw new Error('useAppLock must be used inside <AppLockProvider>');
  return ctx;
}
