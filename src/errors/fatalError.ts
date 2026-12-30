type Listener = (error: unknown) => void;

let listener: Listener | null = null;

/** Rejestruje widok, który pokazuje błędy spoza rysowania; zwraca funkcję wypisującą. */
export function onFatalError(next: Listener): () => void {
  listener = next;
  return () => {
    if (listener === next) listener = null;
  };
}

/** Pokazuje błąd na ekranie; `false`, gdy nie ma gdzie (np. aplikacja jeszcze się nie narysowała). */
export function showFatalError(error: unknown): boolean {
  if (!listener) return false;
  listener(error);
  return true;
}
