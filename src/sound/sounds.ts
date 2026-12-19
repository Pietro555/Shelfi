/** Dźwięki interfejsu (pliki w `assets/sounds/`, generowane przez `scripts/generate-sounds.js`). */
export type SoundName = 'scan' | 'scanDuplicate' | 'added' | 'sleeveCd' | 'sleeveVinyl' | 'tick' | 'ding';

/** Ustawienie dźwięków: `off` – cisza, `scanner` – tylko odczyt kodu, `all` – wszystkie dźwięki interfejsu. */
export type SoundLevel = 'off' | 'scanner' | 'all';

export const SOUND_LEVELS: readonly SoundLevel[] = ['off', 'scanner', 'all'];

export const SOUND_LEVEL_LABELS: Record<SoundLevel, string> = {
  off: 'Wyłączone',
  scanner: 'Tylko skaner',
  all: 'Wszystkie',
};

export const SOUND_LEVEL_HINTS: Record<SoundLevel, string> = {
  off: 'Bez dźwięków (wibracja przy skanie zostaje)',
  scanner: 'Krótki sygnał po odczycie kodu',
  all: 'Też dodanie płyty, wysuwanie płyty i losowanie',
};

const SCANNER: readonly SoundName[] = ['scan', 'scanDuplicate'];

/** Czy przy danym ustawieniu dźwięk ma zagrać. */
export function soundAllowed(level: SoundLevel, name: SoundName): boolean {
  if (level === 'off') return false;
  return level === 'all' || SCANNER.includes(name);
}
