import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Card, Screen, T } from '@/components/ui';
import { CRISIS_NOTE, EXERCISES } from '@/constants/exercises';
import { useTheme } from '@/context/ThemeContext';

export default function Calm() {
  const { colors } = useTheme();
  return (
    <Screen>
      <T variant="title">Calm</T>
      <T variant="muted">Guided exercises for when things feel like a lot. Breathing exercises use gentle vibrations so you can follow along with your eyes closed.</T>
      {EXERCISES.map((e) => (
        <Pressable key={e.id} onPress={() => router.push(`/exercise/${e.id}`)} accessibilityRole="button" accessibilityLabel={e.title}>
          {({ pressed }) => (
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, opacity: pressed ? 0.7 : 1 }}>
              <T style={{ fontSize: 34 }}>{e.emoji}</T>
              <View style={{ flex: 1 }}>
                <T variant="heading">{e.title}</T>
                <T variant="small">{e.subtitle}</T>
              </View>
              <T style={{ color: colors.primary, fontSize: 22 }}>›</T>
            </Card>
          )}
        </Pressable>
      ))}
      <Card style={{ backgroundColor: colors.surfaceAlt }}>
        <T variant="small">{CRISIS_NOTE}</T>
      </Card>
    </Screen>
  );
}
