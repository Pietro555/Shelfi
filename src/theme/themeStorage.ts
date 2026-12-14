import { choiceSetting } from '@/settings/kvStore';

import type { ThemeChoice } from './themes';

export type { KeyValueStore } from '@/settings/kvStore';

const setting = choiceSetting<ThemeChoice>('shelfi.theme', ['auto', 'light', 'dark', 'pink'], 'auto');

export const loadThemeChoice = setting.load;
export const saveThemeChoice = setting.save;
/** Zapisany wybór odczytany asynchronicznie albo `null` (brak, błąd, magazyn bez odczytu async). */
export const loadThemeChoiceAsync = setting.loadAsync;
