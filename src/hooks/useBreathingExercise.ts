import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import type { BreathPhase } from '@/constants/exercises';

export type BreathingStatus = 'idle' | 'running' | 'paused' | 'done';

const haptic = (phase: BreathPhase['label']) => {
  if (Platform.OS === 'web') return;
  // Different haptic "feel" per phase so the user can follow with eyes closed.
  if (phase === 'Breathe in') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  else if (phase === 'Breathe out') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  else Haptics.selectionAsync();
};

/**
 * Custom hook: drives a paced-breathing session — phase timer, cycle counting and
 * haptic cues (device feature) at every phase change.
 */
export function useBreathingExercise(phases: BreathPhase[], cycles: number, hapticsEnabled = true) {
  const [status, setStatus] = useState<BreathingStatus>('idle');
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [cycle, setCycle] = useState(1);
  const [secondsLeft, setSecondsLeft] = useState(phases[0]?.seconds ?? 0);
  const elapsed = useRef(0);

  const phase = phases[phaseIndex];

  useEffect(() => {
    if (status !== 'running') return;
    const id = setInterval(() => {
      elapsed.current += 1;
      setSecondsLeft((s) => {
        if (s > 1) return s - 1;
        // advance phase
        const nextIndex = (phaseIndex + 1) % phases.length;
        const wrapped = nextIndex === 0;
        if (wrapped && cycle >= cycles) {
          setStatus('done');
          if (hapticsEnabled && Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          return 0;
        }
        if (wrapped) setCycle((c) => c + 1);
        setPhaseIndex(nextIndex);
        if (hapticsEnabled) haptic(phases[nextIndex].label);
        return phases[nextIndex].seconds;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [status, phaseIndex, cycle, cycles, phases, hapticsEnabled]);

  const start = useCallback(() => {
    elapsed.current = 0;
    setPhaseIndex(0);
    setCycle(1);
    setSecondsLeft(phases[0].seconds);
    setStatus('running');
    if (hapticsEnabled) haptic(phases[0].label);
  }, [phases, hapticsEnabled]);

  const pause = useCallback(() => setStatus('paused'), []);
  const resume = useCallback(() => setStatus('running'), []);
  const reset = useCallback(() => {
    setStatus('idle');
    setPhaseIndex(0);
    setCycle(1);
    setSecondsLeft(phases[0].seconds);
  }, [phases]);

  return { status, phase, phaseIndex, cycle, cycles, secondsLeft, elapsedSec: () => elapsed.current, start, pause, resume, reset };
}
