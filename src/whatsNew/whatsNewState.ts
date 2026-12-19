import type { KeyValueStore } from '@/settings/kvStore';
import { isNewerVersion } from '@/update/version';

export const WHATS_NEW_KEY = 'shelfi.whatsNew.seen';
/** Bez internetu po aktualizacji próbujemy przy kolejnych startach najwyżej przez tydzień. */
export const PENDING_LIMIT_MS = 7 * 24 * 60 * 60 * 1000;

interface Seen {
  /** Ostatnio widziana wersja; `null` – nieznana (aktualizacja z wersji sprzed tej funkcji). */
  version: string | null;
  /** Kiedy pierwszy raz próbowaliśmy pokazać zmiany nowszej wersji. */
  pendingSince?: number;
}

export type WhatsNewDecision = { show: false } | { show: true; after: string | null };

function read(store: KeyValueStore): Seen | null {
  try {
    const raw = store.getItemSync(WHATS_NEW_KEY);
    const v = raw ? (JSON.parse(raw) as Partial<Seen> | null) : null;
    if (!v || (typeof v.version !== 'string' && v.version !== null)) return null;
    return typeof v.pendingSince === 'number' ? { version: v.version, pendingSince: v.pendingSince } : { version: v.version };
  } catch {
    return null;
  }
}

function write(store: KeyValueStore, value: Seen): void {
  try {
    store.setItemSync(WHATS_NEW_KEY, JSON.stringify(value));
  } catch {
    // bez zapisu okno pokaże się przy następnym starcie
  }
}

export function markWhatsNewSeen(store: KeyValueStore, currentVersion: string): void {
  write(store, { version: currentVersion });
}

/**
 * Czy po starcie pokazać „Co nowego”. Świeża instalacja (brak zapisu i pusta kolekcja) – nie, tylko zapis wersji.
 * Brak zapisu przy niepustej kolekcji to aktualizacja z wersji sprzed tej funkcji – opis tylko bieżącej wersji.
 */
export function decideWhatsNew(opts: {
  store: KeyValueStore;
  currentVersion: string;
  hasCollection: boolean;
  now?: number;
}): WhatsNewDecision {
  const { store, currentVersion, hasCollection, now = Date.now() } = opts;
  let seen = read(store);
  if (!seen) {
    if (!hasCollection) {
      markWhatsNewSeen(store, currentVersion);
      return { show: false };
    }
    seen = { version: null };
  }
  if (seen.version !== null && !isNewerVersion(currentVersion, seen.version)) return { show: false };
  if (seen.pendingSince === undefined) {
    write(store, { version: seen.version, pendingSince: now });
  } else if (now - seen.pendingSince > PENDING_LIMIT_MS) {
    markWhatsNewSeen(store, currentVersion);
    return { show: false };
  }
  return { show: true, after: seen.version };
}

/** Narzędzia deweloperskie: jak po aktualizacji z wersji sprzed „Co nowego” (przy niepustej kolekcji okno po restarcie). */
export function forgetWhatsNewSeen(store: KeyValueStore): void {
  try {
    store.setItemSync(WHATS_NEW_KEY, '');
  } catch {
    // bez znaczenia w narzędziach deweloperskich
  }
}
