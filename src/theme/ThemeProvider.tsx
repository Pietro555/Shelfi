import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';

import { resolveTheme } from './resolveTheme';
import { loadThemeChoice, loadThemeChoiceAsync, saveThemeChoice, type KeyValueStore } from './themeStorage';
import { THEMES, type Theme, type ThemeChoice } from './themes';

interface ThemeState {
  theme: Theme;
  choice: ThemeChoice;
  setChoice: (choice: ThemeChoice) => void;
}

// Bez providera (np. w testach komponentów) – motyw jasny.
const ThemeContext = createContext<ThemeState>({ theme: THEMES.light, choice: 'auto', setChoice: () => {} });

function defaultStore(): KeyValueStore | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-sqlite/kv-store').Storage as KeyValueStore;
  } catch {
    return null;
  }
}

/** Motyw aplikacji: wybór użytkownika zapisany na telefonie, `auto` śledzi motyw systemu na żywo. */
export function ThemeProvider({ children, store }: { children: ReactNode; store?: KeyValueStore | null }) {
  const kv = useMemo(() => (store === undefined ? defaultStore() : store), [store]);
  const system = useColorScheme();
  const [choice, setChoiceState] = useState<ThemeChoice>(() => (kv ? loadThemeChoice(kv) : 'auto'));

  const changedByUser = useRef(false);

  // Web: baza klucz–wartość startuje w tle, więc odczyt synchroniczny na starcie daje `auto` – doczytaj zapis.
  useEffect(() => {
    if (!kv) return;
    let cancelled = false;
    loadThemeChoiceAsync(kv).then((saved) => {
      if (!cancelled && saved && !changedByUser.current) setChoiceState(saved);
    });
    return () => {
      cancelled = true;
    };
  }, [kv]);

  const setChoice = useCallback(
    (next: ThemeChoice) => {
      changedByUser.current = true;
      setChoiceState(next);
      try {
        if (kv) saveThemeChoice(kv, next);
      } catch {
        // zapis się nie udał – motyw działa do końca sesji
      }
    },
    [kv],
  );

  // Tryb aplikacji dla systemu (Android: kolor ikon paska nawigacji przy edge-to-edge, klawiatura, okna Alert).
  // `auto` zdejmuje wymuszenie, więc useColorScheme znów zwraca motyw systemu. Na web tej funkcji nie ma.
  useEffect(() => {
    if (typeof Appearance.setColorScheme !== 'function') return;
    Appearance.setColorScheme(choice === 'auto' ? 'auto' : THEMES[choice].dark ? 'dark' : 'light');
  }, [choice]);

  const value = useMemo(
    () => ({ theme: resolveTheme(choice, system), choice, setChoice }),
    [choice, system, setChoice],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = (): Theme => useContext(ThemeContext).theme;

export function useThemeChoice(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const { choice, setChoice } = useContext(ThemeContext);
  return [choice, setChoice];
}
