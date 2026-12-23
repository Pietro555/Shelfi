/** Stan odtwarzacza fragmentów. */
export interface PreviewStatus {
  playing: boolean;
  positionSec: number;
  durationSec: number;
  /** Fragment właśnie się skończył. */
  finished: boolean;
  /** Treść błędu odtwarzacza albo `null`. */
  error: string | null;
}

/** Odtwarzacz 30-sekundowych fragmentów (w aplikacji jeden wspólny, przez `expo-audio`). */
export interface PreviewPlayer {
  play(url: string): void;
  pause(): void;
  resume(): void;
  stop(): void;
  /** Przewinięcie bieżącego fragmentu do podanej sekundy. */
  seekTo(seconds: number): void;
  /** Zwraca funkcję wypisującą słuchacza. */
  subscribe(listener: (status: PreviewStatus) => void): () => void;
}
