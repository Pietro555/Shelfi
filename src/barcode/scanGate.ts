import { normalizeBarcode } from './normalize';

export interface ScanGate {
  /** Zwraca kod przy `confirmations`-tym identycznym, poprawnym odczycie z rzędu; potem `null` do `reset()`. */
  accept(raw: string): string | null;
  reset(): void;
}

/** Filtr odczytów kamery: chroni przed pojedynczym błędnym odczytem i przed serią zdarzeń po akceptacji. */
export function createScanGate(confirmations = 2): ScanGate {
  let last: string | null = null;
  let streak = 0;
  let locked = false;

  return {
    accept(raw) {
      if (locked) {
        return null;
      }
      const code = raw.trim();
      if (!normalizeBarcode(code)) {
        return null;
      }
      streak = code === last ? streak + 1 : 1;
      last = code;
      if (streak < confirmations) {
        return null;
      }
      locked = true;
      return code;
    },
    reset() {
      last = null;
      streak = 0;
      locked = false;
    },
  };
}
