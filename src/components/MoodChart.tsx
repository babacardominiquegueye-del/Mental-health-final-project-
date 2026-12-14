import { View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { MOODS, moodFor } from '@/constants/moods';
import { useTheme } from '@/context/ThemeContext';
import type { DayPoint } from '@/hooks/useMoodStats';
import { T } from './ui';

/** Line chart of daily average mood (1–5). Days with no entry leave a gap. */
export function MoodLineChart({ days, width, height = 180 }: { days: DayPoint[]; width: number; height?: number }) {
  const { colors } = useTheme();
  const padL = 28;
  const padR = 8;
  const padT = 10;
  const padB = 22;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const x = (i: number) => padL + (days.length <= 1 ? innerW / 2 : (i / (days.length - 1)) * innerW);
  const y = (v: number) => padT + innerH - ((v - 1) / 4) * innerH;

  // Build path segments, breaking on days without data
  let d = '';
  let pen = false;
  days.forEach((p, i) => {
    if (p.average == null) {
      pen = false;
      return;
    }
    d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.average).toFixed(1)} `;
    pen = true;
  });

  return (
    <Svg width={width} height={height} accessibilityLabel="Daily average mood chart">
      {MOODS.map((m) => (
        <Line key={m.level} x1={padL} x2={width - padR} y1={y(m.level)} y2={y(m.level)} stroke={colors.border} strokeWidth={1} />
      ))}
      {MOODS.map((m) => (
        <SvgText key={`l${m.level}`} x={2} y={y(m.level) + 5} fontSize={13}>
          {m.emoji}
        </SvgText>
      ))}
      <Path d={d} stroke={colors.primary} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      {days.map((p, i) =>
        p.average == null ? null : <Circle key={p.dateKey} cx={x(i)} cy={y(p.average)} r={4.5} fill={moodFor(p.average).color} stroke={colors.surface} strokeWidth={1.5} />,
      )}
      {days.map((p, i) => (
        <SvgText key={`x${p.dateKey}`} x={x(i)} y={height - 6} fontSize={10} fill={colors.textMuted} textAnchor="middle">
          {p.label}
        </SvgText>
      ))}
    </Svg>
  );
}

/** Horizontal bars, label on the left, value on the right. */
export function HBarList({ items }: { items: { label: string; value: number; color?: string; caption?: string }[] }) {
  const { colors } = useTheme();
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <View style={{ gap: 10 }}>
      {items.map((it) => (
        <View key={it.label} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T>{it.label}</T>
            <T variant="small">{it.caption ?? it.value}</T>
          </View>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
            <View style={{ width: `${(it.value / max) * 100}%`, height: '100%', borderRadius: 5, backgroundColor: it.color ?? colors.primary }} />
          </View>
        </View>
      ))}
    </View>
  );
}
