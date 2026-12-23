import { defaultKvStore, type KeyValueStore } from '@/settings/kvStore';

/**
 * Dziennik zdarzeń aplikacji do diagnozy błędów na telefonie (Narzędzia deweloperskie → Logi).
 * Zostaje tylko w telefonie: ostatnie wpisy, bez parametrów z adresów (tokeny, treść wyszukiwania).
 */
export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEntry {
  id: number;
  /** Czas w milisekundach (epoch). */
  at: number;
  level: LogLevel;
  /** Część aplikacji, np. „sieć”, „odsłuch”. */
  tag: string;
  text: string;
}

export interface AppLog {
  info(tag: string, text: string): void;
  warn(tag: string, text: string): void;
  error(tag: string, text: string): void;
  /** Wpisy od najstarszego; ta sama tablica, dopóki nic się nie zmieni. */
  entries(): readonly LogEntry[];
  clear(): void;
  /** Zwraca funkcję wypisującą słuchacza. */
  subscribe(listener: () => void): () => void;
}

export const LOG_LIMIT = 300;
const TEXT_LIMIT = 500;
const SAVE_DELAY_MS = 1000;
const KEY = 'shelfi.log';

/** Usuwa z adresów wszystko po „?” i skraca długie teksty. */
export function cleanLogText(text: string): string {
  const clean = text.replace(/(\b[a-z][a-z0-9+.-]*:\/\/[^\s?#"']*)[?#][^\s"']*/gi, '$1?…');
  return clean.length > TEXT_LIMIT ? `${clean.slice(0, TEXT_LIMIT)}…` : clean;
}

/** Nazwa i treść błędu do wpisu w dzienniku. */
export function errorText(e: unknown): string {
  return e instanceof Error ? `${e.name}: ${e.message}` : String(e);
}

function readSaved(store: KeyValueStore | null): LogEntry[] {
  try {
    const saved: unknown = JSON.parse(store?.getItemSync(KEY) ?? '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter(
      (e): e is LogEntry =>
        !!e &&
        typeof e.id === 'number' &&
        typeof e.at === 'number' &&
        typeof e.tag === 'string' &&
        typeof e.text === 'string',
    );
  } catch {
    return [];
  }
}

/** Dziennik na podanym magazynie; żadna metoda nie rzuca wyjątku. */
export function createLog(getStore: () => KeyValueStore | null, now: () => number = Date.now): AppLog {
  let items: readonly LogEntry[] | null = null;
  // Magazyn brany raz, przy pierwszym użyciu dziennika.
  let kv: KeyValueStore | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const listeners = new Set<() => void>();

  const load = (): readonly LogEntry[] => {
    if (!items) {
      kv = getStore();
      items = readSaved(kv).slice(-LOG_LIMIT);
    }
    return items;
  };

  const save = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    try {
      kv?.setItemSync(KEY, JSON.stringify(items ?? []));
    } catch {
      // bez zapisu dziennik działa do końca sesji
    }
  };

  const changed = (saveNow: boolean) => {
    // Błąd zapisujemy od razu (aplikacja może się zaraz zamknąć), resztę zbiorczo.
    if (saveNow) save();
    else timer ??= setTimeout(save, SAVE_DELAY_MS);
    listeners.forEach((listener) => listener());
  };

  const add = (level: LogLevel, tag: string, text: string) => {
    const before = load();
    const id = (before[before.length - 1]?.id ?? 0) + 1;
    items = [...before, { id, at: now(), level, tag, text: cleanLogText(text) }].slice(-LOG_LIMIT);
    changed(level === 'error');
  };

  return {
    info: (tag, text) => add('info', tag, text),
    warn: (tag, text) => add('warn', tag, text),
    error: (tag, text) => add('error', tag, text),
    entries: load,
    clear() {
      load();
      items = [];
      changed(true);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

/** Wspólny dziennik aplikacji. */
export const appLog: AppLog = createLog(defaultKvStore);

const two = (n: number) => String(n).padStart(2, '0');

/** Czas wpisu: `MM-DD GG:MM:SS` (czas telefonu). */
export function formatLogTime(at: number): string {
  const d = new Date(at);
  return `${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}

const LEVEL_LABELS: Record<LogLevel, string> = { info: 'INFO', warn: 'UWAGA', error: 'BŁĄD' };

/** Cały dziennik jako tekst do skopiowania albo udostępnienia. */
export function formatLog(entries: readonly LogEntry[], header: string): string {
  return [header, ...entries.map((e) => `${formatLogTime(e.at)} ${LEVEL_LABELS[e.level]} [${e.tag}] ${e.text}`)].join(
    '\n',
  );
}
