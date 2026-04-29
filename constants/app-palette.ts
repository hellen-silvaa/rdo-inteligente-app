export type AppScheme = 'light' | 'dark';

export function getAppPalette(scheme: AppScheme) {
  if (scheme === 'dark') {
    return {
      background: '#0f172a',
      surface: '#111827',
      surfaceSoft: '#1e293b',
      card: '#0b1220',
      text: '#f8fafc',
      textMuted: '#cbd5e1',
      border: '#334155',
      primary: '#7aa7ff',
      primarySoft: '#1d4ed8',
      primaryText: '#f8fafc',
      success: '#86efac',
      successText: '#d1fae5',
      warning: '#fde68a',
      warningText: '#fffbeb',
      danger: '#fca5a5',
      dangerText: '#fee2e2',
      chipBackground: 'rgba(122,167,255,0.18)',
    };
  }

  return {
    background: '#f8fafc',
    surface: '#ffffff',
    surfaceSoft: '#eef2ff',
    card: '#ffffff',
    text: '#0f172a',
    textMuted: '#475569',
    border: '#dbe4f0',
    primary: '#7c9cff',
    primarySoft: '#dbeafe',
    primaryText: '#0f172a',
    success: '#34d399',
    successText: '#065f46',
    warning: '#fbbf24',
    warningText: '#92400e',
    danger: '#f87171',
    dangerText: '#991b1b',
    chipBackground: '#eef2ff',
  };
}