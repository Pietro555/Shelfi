export type ThemeChoice = 'auto' | 'light' | 'dark' | 'pink';
export type ThemeName = Exclude<ThemeChoice, 'auto'>;

export interface ThemeColors {
  /** Tło ekranów. */
  background: string;
  /** Karty, pola, nagłówek. */
  surface: string;
  /** Wyróżnione tło (zaznaczony chip, placeholder okładki). */
  surfaceAlt: string;
  text: string;
  textMuted: string;
  border: string;
  /** Główne przyciski i aktywne elementy. */
  primary: string;
  onPrimary: string;
  /** Akcent (linki, ikony aktywne). */
  accent: string;
  danger: string;
  warningBg: string;
  warningText: string;
}

export interface Theme {
  name: ThemeName;
  /** Ciemne tło: jasne ikony paska stanu, jasny tekst. */
  dark: boolean;
  colors: ThemeColors;
  radius: { s: number; m: number; l: number };
  /** Odstępy w wielokrotnościach 4. */
  space: (n: number) => number;
}

const base = { radius: { s: 6, m: 10, l: 16 }, space: (n: number) => n * 4 };

export const THEMES: Record<ThemeName, Theme> = {
  light: {
    ...base,
    name: 'light',
    dark: false,
    colors: {
      background: '#F5F6F8',
      surface: '#FFFFFF',
      surfaceAlt: '#E9EDF2',
      text: '#1F2733',
      textMuted: '#5B6575',
      border: '#DDE2E8',
      primary: '#2F3B4C',
      onPrimary: '#FFFFFF',
      accent: '#3F64A0',
      danger: '#B3261E',
      warningBg: '#FFF4D6',
      warningText: '#6B4E00',
    },
  },
  dark: {
    ...base,
    name: 'dark',
    dark: true,
    colors: {
      background: '#15181D',
      surface: '#1E232B',
      surfaceAlt: '#2A313C',
      text: '#E8ECF2',
      textMuted: '#A3ACB9',
      border: '#323946',
      primary: '#8FB0E3',
      onPrimary: '#10151C',
      accent: '#8FB0E3',
      danger: '#FF8A80',
      warningBg: '#3A3220',
      warningText: '#F3D98B',
    },
  },
  pink: {
    ...base,
    name: 'pink',
    dark: false,
    colors: {
      background: '#F8E6EA',
      surface: '#FFF7F9',
      surfaceAlt: '#F2D6DD',
      text: '#3E2530',
      textMuted: '#74525E',
      border: '#EBC9D2',
      primary: '#5A3440',
      onPrimary: '#FFFFFF',
      accent: '#A8495F',
      danger: '#A3253A',
      warningBg: '#FFF1D6',
      warningText: '#6B4E00',
    },
  },
};

export const THEME_LABELS: Record<ThemeChoice, string> = {
  auto: 'Automatyczny',
  light: 'Jasny',
  dark: 'Ciemny',
  pink: 'Różowy',
};
