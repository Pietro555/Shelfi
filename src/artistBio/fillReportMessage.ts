import type { FillReport } from './fillMissingImages';

/** Komunikat dla użytkownika po uzupełnianiu zdjęć artystów. */
export function fillReportMessage(r: FillReport): string {
  if (r.missing === 0) {
    return 'Wszyscy artyści z MusicBrainz mają już zdjęcia.';
  }
  const parts = [`Uzupełnione zdjęcia: ${r.filled}.`, `Bez zdjęcia w Wikipedii: ${r.noImage}.`];
  if (r.failed > 0) {
    parts.push(`Nie udało się pobrać: ${r.failed}${r.lastError ? ` (${r.lastError})` : ''}.`);
  }
  return parts.join(' ');
}
