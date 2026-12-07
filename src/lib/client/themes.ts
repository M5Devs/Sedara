export type TweetTheme = {
  id: 'light' | 'dim' | 'dark';
  name: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  textMuted: string;
  border: string;
  accent: string;
  isDark: boolean;
};

export const TWEET_THEMES: TweetTheme[] = [
  {
    id: 'light',
    name: 'Light',
    surface: '#ffffff',
    surfaceMuted: '#f7f9f9',
    text: '#0f1419',
    textMuted: '#536471',
    border: '#cfd9de',
    accent: '#1d9bf0',
    isDark: false
  },
  {
    id: 'dim',
    name: 'Dim',
    surface: '#15202b',
    surfaceMuted: '#1e2732',
    text: '#f7f9f9',
    textMuted: '#8b98a5',
    border: '#38444d',
    accent: '#1d9bf0',
    isDark: true
  },
  {
    id: 'dark',
    name: 'Dark',
    surface: '#000000',
    surfaceMuted: '#16181c',
    text: '#e7e9ea',
    textMuted: '#71767b',
    border: '#2f3336',
    accent: '#1d9bf0',
    isDark: true
  }
];

export type Gradient = {
  id: string;
  name: string;
  css: string;
};

export const GRADIENTS: Gradient[] = [
  { id: 'none', name: 'None', css: 'transparent' },
  { id: 'aurora', name: 'Aurora', css: 'linear-gradient(135deg, #6d28d9 0%, #2563eb 48%, #06b6d4 100%)' },
  { id: 'sunset', name: 'Sunset', css: 'linear-gradient(135deg, #f97316 0%, #db2777 55%, #7c3aed 100%)' },
  { id: 'ocean', name: 'Ocean', css: 'linear-gradient(135deg, #0ea5e9 0%, #1e3a8a 55%, #0f172a 100%)' },
  { id: 'mint', name: 'Mint', css: 'linear-gradient(135deg, #34d399 0%, #06b6d4 60%, #1e3a8a 100%)' },
  { id: 'ember', name: 'Ember', css: 'linear-gradient(135deg, #fbbf24 0%, #ef4444 55%, #7f1d1d 100%)' },
  { id: 'graphite', name: 'Graphite', css: 'linear-gradient(135deg, #475569 0%, #1e293b 60%, #020617 100%)' }
];

export function getTheme(id: string): TweetTheme {
  return TWEET_THEMES.find((theme) => theme.id === id) ?? TWEET_THEMES[1]!;
}

export function getGradient(id: string): Gradient {
  return GRADIENTS.find((gradient) => gradient.id === id) ?? GRADIENTS[0]!;
}
