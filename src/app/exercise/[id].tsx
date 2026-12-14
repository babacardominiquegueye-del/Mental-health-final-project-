import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { Button, Card, Screen, T } from '@/components/ui';
import { exerciseById, type Exercise } from '@/constants/exercises';
import { useJournal } from '@/context/JournalContext';
import { useTheme } from '@/context/ThemeContext';
import { useBreathingExercise } from '@/hooks/useBreathingExercise';

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exercise = exerciseById(id);
  if (!exercise) {
    return (
      <Screen>
        <T variant="muted">Exercise not found.</T>
      </Screen>
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: exercise.title }} />
      {exercise.kind === 'breathing' ? <Breathing exercise={exercise} /> : <Steps exercise={exercise} />}
    </>
  );
}

function Breathing({ exercise }: { exercise: Exercise }) {
  const { colors } = useTheme();
  const { logSession } = useJournal();
  const b = useBreathingExercise(exercise.phases!, exercise.cycles ?? 4);
  const [scale] = useState(() => new Animated.Value(0.55));
  const logged = useRef(false);

  // Animate the circle: grow on inhale, shrink on exhale, stay on hold.
  useEffect(() => {
    if (b.status !== 'running') return;
    const target = b.phase.label === 'Breathe in' ? 1 : b.phase.label === 'Breathe out' ? 0.55 : null;
    if (target === null) return;
    const anim = Animated.timing(scale, { toValue: target, duration: b.phase.seconds * 1000, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [b.status, b.phaseIndex, b.cycle, b.phase, scale]);

  useEffect(() => {
    if (b.status === 'done' && !logged.current) {
      logged.current = true;
      logSession(exercise.id, b.elapsedSec()).catch(() => {});
    }
    if (b.status === 'idle') {
      logged.current = false;
      scale.setValue(0.55);
    }
  }, [b, exercise.id, logSession, scale]);

  const totalSec = exercise.phases!.reduce((a, p) => a + p.seconds, 0) * (exercise.cycles ?? 4);

  return (
    <Screen scroll={false} style={{ alignItems: 'center', justifyContent: 'space-between', paddingVertical: 32 }}>
      <T variant="muted" style={{ textAlign: 'center' }}>{exercise.subtitle}</T>
      <View style={{ width: 280, height: 280, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View
          style={{ position: 'absolute', width: 280, height: 280, borderRadius: 140, backgroundColor: colors.primary + '40', transform: [{ scale }] }}
        />
        <Animated.View
          style={{ position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: colors.primary + '70', transform: [{ scale }] }}
        />
        {b.status === 'done' ? (
          <T variant="title">Well done 💜</T>
        ) : b.status === 'idle' ? (
          <T variant="heading">Ready?</T>
        ) : (
          <View style={{ alignItems: 'center' }}>
            <T variant="title">{b.phase.label}</T>
            <T style={{ fontSize: 44, fontWeight: '200' }}>{b.secondsLeft}</T>
          </View>
        )}
      </View>
      <View style={{ alignSelf: 'stretch', gap: 12 }}>
        <T variant="small" style={{ textAlign: 'center' }}>
          {b.status === 'idle'
            ? `${exercise.cycles} rounds · about ${Math.round(totalSec / 60)} min · feel the vibration at each change`
            : b.status === 'done'
              ? 'Notice how your body feels now.'
              : `Round ${b.cycle} of ${b.cycles}`}
        </T>
        {b.status === 'idle' ? <Button title="Begin" onPress={b.start} /> : null}
        {b.status === 'running' ? <Button title="Pause" variant="secondary" onPress={b.pause} /> : null}
        {b.status === 'paused' ? <Button title="Resume" onPress={b.resume} /> : null}
        {b.status === 'paused' ? <Button title="Restart" variant="ghost" onPress={b.reset} /> : null}
        {b.status === 'done' ? (
          <>
            <Button title="Log how I feel now" onPress={() => router.replace('/entry/new')} />
            <Button title="Again" variant="ghost" onPress={b.reset} />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

function Steps({ exercise }: { exercise: Exercise }) {
  const { logSession } = useJournal();
  const steps = exercise.steps!;
  const [i, setI] = useState(0);
  const startedAt = useRef(0);
  const done = i >= steps.length;

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  useEffect(() => {
    if (done) logSession(exercise.id, Math.round((Date.now() - startedAt.current) / 1000)).catch(() => {});
  }, [done, exercise.id, logSession]);

  return (
    <Screen scroll={false} style={{ justifyContent: 'space-between', paddingVertical: 32 }}>
      <T variant="muted">{exercise.subtitle}</T>
      <Card style={{ minHeight: 200, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <T style={{ fontSize: 48 }}>{done ? '💜' : exercise.emoji}</T>
        <T variant="heading" style={{ textAlign: 'center', lineHeight: 28 }}>
          {done ? 'You did it. Take a moment before moving on.' : steps[i]}
        </T>
        {!done ? <T variant="small">Step {i + 1} of {steps.length}</T> : null}
      </Card>
      <View style={{ gap: 12 }}>
        {done ? (
          <>
            <Button title="Log how I feel now" onPress={() => router.replace('/entry/new')} />
            <Button title="Start over" variant="ghost" onPress={() => { startedAt.current = Date.now(); setI(0); }} />
          </>
        ) : (
          <>
            <Button title={i === steps.length - 1 ? 'Finish' : 'Next'} onPress={() => setI((n) => n + 1)} />
            {i > 0 ? <Button title="Back" variant="ghost" onPress={() => setI((n) => n - 1)} /> : null}
          </>
        )}
      </View>
    </Screen>
  );
}
