/**
 * Kopia pliku bazy przed migracją schematu (nowa wersja aplikacji). Migracje Drizzle są w transakcji,
 * ale migracja, która się uda i mimo to zgubi dane, nie da się cofnąć – kopia pozwala je odzyskać.
 */
type Journal = { entries: { when: number }[] };

/** Czas (`created_at`) ostatniej zastosowanej migracji albo `null` dla nowej bazy. */
export function lastAppliedMigrationAt(first: (query: string) => Record<string, unknown> | null): number | null {
  try {
    const row = first('SELECT created_at AS at FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 1');
    const at = row?.at;
    return typeof at === 'number' ? at : at != null ? Number(at) : null;
  } catch {
    return null; // brak tabeli = nowa baza
  }
}

/** Czy przed migracją warto skopiować bazę: istniejąca baza i migracje, których jeszcze nie zastosowano. */
export function needsSnapshot(lastAppliedAt: number | null, journal: Journal): boolean {
  if (lastAppliedAt === null) return false;
  return journal.entries.some((e) => e.when > lastAppliedAt);
}

/** Robi kopię, gdy trzeba. Błąd kopii nie blokuje startu (zwraca `false`). */
export async function snapshotBeforeMigrations(input: {
  lastAppliedAt: number | null;
  journal: Journal;
  snapshot: () => Promise<void>;
}): Promise<boolean> {
  if (!needsSnapshot(input.lastAppliedAt, input.journal)) return false;
  try {
    await input.snapshot();
    return true;
  } catch {
    return false;
  }
}
