import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppLock } from '@/context/AppLockContext';
import { useTheme } from '@/context/ThemeContext';
import { Button, T } from './ui';

/** Full-screen overlay shown while the biometric app lock is engaged. */
export function LockScreen() {
  const { colors } = useTheme();
  const { unlock } = useAppLock();

  useEffect(() => {
    unlock().catch(() => {});
  }, [unlock]);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32, zIndex: 100 }]}>
      <T style={{ fontSize: 56 }}>🔒</T>
      <T variant="title">Journal locked</T>
      <T variant="muted" style={{ textAlign: 'center' }}>Your entries are private. Unlock with Face ID, fingerprint or your device passcode.</T>
      <Button title="Unlock" onPress={() => unlock()} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}
