export type AppScheme = 'light' | 'dark';

// Linguagem esportiva/industrial: preto e branco de alto contraste + laranja de sinalização.
const light = {
  background: '#ffffff',
  surface: '#f4f4f2',
  surfaceSoft: '#e9e9e6',
  text: '#0b0b0b',
  textMuted: '#62625d',
  border: '#deded9',
  primary: '#0b0b0b',
  primaryText: '#ffffff',
  accent: '#d9480f',
  success: '#146c43',
  successSoft: '#e2f2e9',
  warning: '#855400',
  warningSoft: '#fff1d1',
  danger: '#b42318',
  dangerSoft: '#fde8e6',
  dangerText: '#ffffff',
};

const dark: typeof light = {
  background: '#0b0b0b',
  surface: '#171716',
  surfaceSoft: '#232321',
  text: '#f6f6f3',
  textMuted: '#a3a39d',
  border: '#2f2f2c',
  primary: '#f6f6f3',
  primaryText: '#0b0b0b',
  accent: '#ff6a2b',
  success: '#5fd39a',
  successSoft: '#10281d',
  warning: '#f5c04e',
  warningSoft: '#2c220b',
  danger: '#ff7a6e',
  dangerSoft: '#33120f',
  dangerText: '#1c0503',
};

export type Palette = typeof light;

export function getAppPalette(scheme: AppScheme): Palette {
  return scheme === 'dark' ? dark : light;
}
