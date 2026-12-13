import { THEMES, type Theme, type ThemeChoice } from './themes';

/** Motyw do wyświetlenia: wybór użytkownika, a dla `auto` – motyw systemu (brak informacji = jasny). */
export function resolveTheme(choice: ThemeChoice, system: string | null | undefined): Theme {
  if (choice === 'auto') {
    return system === 'dark' ? THEMES.dark : THEMES.light;
  }
  return THEMES[choice];
}
