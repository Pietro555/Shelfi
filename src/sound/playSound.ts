import { nativeSoundEngine } from './nativeSoundEngine';
import { currentSoundLevel } from './soundLevel';
import { soundAllowed, type SoundLevel, type SoundName } from './sounds';

/** Silnik odtwarzania krótkich dźwięków (w aplikacji `expo-audio`). */
export interface SoundEngine {
  play(name: SoundName): void;
}

/** Odtwarzacz, który sprawdza ustawienie przy każdym dźwięku i nigdy nie rzuca wyjątku. */
export function createSoundPlayer(engine: SoundEngine, level: () => SoundLevel): (name: SoundName) => void {
  return (name) => {
    try {
      if (soundAllowed(level(), name)) engine.play(name);
    } catch {
      // dźwięk jest tylko dodatkiem
    }
  };
}

/** Zagraj dźwięk interfejsu, jeśli pozwala na to ustawienie w Ustawieniach. */
export const playSound = createSoundPlayer(nativeSoundEngine, () => currentSoundLevel());
