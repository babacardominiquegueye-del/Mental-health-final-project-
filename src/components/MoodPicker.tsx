import * as Haptics from 'expo-haptics';
import { Platform, Pressable, Text, View } from 'react-native';
import { MOODS } from '@/constants/moods';
import { radius } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';
import type { MoodLevel } from '@/types';

export function MoodPicker({ value, onChange }: { value: MoodLevel | null; onChange: (m: MoodLevel) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} accessibilityRole="radiogroup">
      {MOODS.map((m) => {
        const selected = value === m.level;
        return (
          <Pressable
            key={m.level}
            accessibilityRole="radio"
            accessibilityLabel={m.label}
            accessibilityState={{ selected }}
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.selectionAsync();
              onChange(m.level);
            }}
            style={{
              alignItems: 'center',
              paddingVertical: 10,
              width: 62,
              borderRadius: radius.md,
              backgroundColor: selected ? m.color + '33' : 'transparent',
              borderWidth: 2,
              borderColor: selected ? m.color : 'transparent',
            }}
          >
            <Text style={{ fontSize: 34 }}>{m.emoji}</Text>
            <Text style={{ fontSize: 12, color: selected ? colors.text : colors.textMuted, marginTop: 4 }}>{m.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
