export type ExerciseKind = 'breathing' | 'grounding' | 'body-scan';

export interface BreathPhase {
  label: 'Breathe in' | 'Hold' | 'Breathe out';
  seconds: number;
}

export interface Exercise {
  id: string;
  title: string;
  subtitle: string;
  kind: ExerciseKind;
  emoji: string;
  /** Breathing exercises: repeated phases */
  phases?: BreathPhase[];
  cycles?: number;
  /** Guided step exercises */
  steps?: string[];
  /** Suggested for moods at or below this level */
  suggestedForMood?: number;
}

export const EXERCISES: Exercise[] = [
  {
    id: 'box-breathing',
    title: 'Box breathing',
    subtitle: '4-4-4-4 · steadies your nervous system',
    kind: 'breathing',
    emoji: '🟦',
    phases: [
      { label: 'Breathe in', seconds: 4 },
      { label: 'Hold', seconds: 4 },
      { label: 'Breathe out', seconds: 4 },
      { label: 'Hold', seconds: 4 },
    ],
    cycles: 4,
    suggestedForMood: 3,
  },
  {
    id: '478-breathing',
    title: '4-7-8 breathing',
    subtitle: 'Long exhale · helps with anxiety and sleep',
    kind: 'breathing',
    emoji: '🌙',
    phases: [
      { label: 'Breathe in', seconds: 4 },
      { label: 'Hold', seconds: 7 },
      { label: 'Breathe out', seconds: 8 },
    ],
    cycles: 4,
    suggestedForMood: 2,
  },
  {
    id: 'grounding-54321',
    title: '5-4-3-2-1 grounding',
    subtitle: 'Use your senses to come back to the present',
    kind: 'grounding',
    emoji: '🌿',
    steps: [
      'Look around and name 5 things you can see.',
      'Notice 4 things you can feel — your feet on the floor, the fabric of your clothes.',
      'Listen for 3 things you can hear.',
      'Notice 2 things you can smell (or two scents you like).',
      'Name 1 thing you can taste, or one kind thing about yourself.',
    ],
    suggestedForMood: 2,
  },
  {
    id: 'body-scan',
    title: 'Mini body scan',
    subtitle: 'Release tension from head to toe',
    kind: 'body-scan',
    emoji: '🫧',
    steps: [
      'Sit or lie comfortably. Close your eyes if that feels okay.',
      'Relax your forehead, jaw and shoulders. Let them drop.',
      'Notice your chest and belly rise and fall with each breath.',
      'Soften your hands and arms. Unclench your fingers.',
      'Feel the weight of your legs and feet. Let them be heavy.',
      'Take one deep breath and slowly open your eyes.',
    ],
  },
];

export const exerciseById = (id: string) => EXERCISES.find((e) => e.id === id);

export const CRISIS_NOTE =
  'Serene is a self-care journal, not a substitute for professional help. If you are in crisis or thinking about harming yourself, contact local emergency services or a crisis line right away.';
