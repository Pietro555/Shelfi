/** Stan odtwarzacza fragmentów. */
export interface PreviewStatus {
  playing: boolean;
  positionSec: number;
  durationSec: number;
  /** Fragment właśnie się skończył. */
  finished: boolean;
}

/** Odtwarzacz 30-sekundowych fragmentów (w aplikacji jeden wspólny, przez `expo-audio`). */
export interface PreviewPlayer {
  play(url: string): void;
  pause(): void;
  resume(): void;
  stop(): void;
  /** Zwraca funkcję wypisującą słuchacza. */
  subscribe(listener: (status: PreviewStatus) => void): () => void;
}
