export interface Palette {
  background: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  border: string;
  danger: string;
  success: string;
}

export const lightPalette: Palette = {
  background: '#F6F4FF',
  surface: '#FFFFFF',
  surfaceAlt: '#EEEAFE',
  text: '#1D1B2C',
  textMuted: '#6B6880',
  primary: '#7C6CF2',
  primaryText: '#FFFFFF',
  border: '#E2DEF5',
  danger: '#D9534F',
  success: '#3FA46A',
};

export const darkPalette: Palette = {
  background: '#14121F',
  surface: '#1F1C2E',
  surfaceAlt: '#2A2640',
  text: '#F1EFFA',
  textMuted: '#A29EB8',
  primary: '#9A8CFF',
  primaryText: '#14121F',
  border: '#332F4A',
  danger: '#FF7A75',
  success: '#5CCB8A',
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = { sm: 8, md: 14, lg: 22, pill: 999 };
