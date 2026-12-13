import type { BatchItem } from './batchStore';

/** Krótki opis stanu pozycji listy skanowania seryjnego. */
export function statusLabel(item: BatchItem): string {
  switch (item.status) {
    case 'searching':
      return 'Szukam…';
    case 'found':
      return 'Znaleziono';
    case 'many':
      return `Kilka wydań (${item.candidates?.length ?? 0})`;
    case 'none':
      return 'Nie znaleziono';
    case 'onShelf':
      return 'Już na półce';
    case 'error':
      return 'Błąd';
    case 'adding':
      return 'Dodaję…';
    case 'added':
      return 'Dodano';
  }
}

export interface BatchSummary {
  total: number;
  found: number;
  searching: number;
  added: number;
  /** Do decyzji: kilka wydań, nie znaleziono albo błąd. */
  needsChoice: number;
}

export function batchSummary(items: readonly BatchItem[]): BatchSummary {
  const count = (...s: BatchItem['status'][]) => items.filter((i) => s.includes(i.status)).length;
  return {
    total: items.length,
    found: count('found'),
    searching: count('searching'),
    added: count('added'),
    needsChoice: count('many', 'none', 'error'),
  };
}
