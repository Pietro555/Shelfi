import type { BackupKind } from '@/backup/exportBackup';
import { DAY_MS, type BackupState, type CollectionStamp } from '@/backupReminder/plan';

import type { AutoBackupSettings } from './settings';

const AUTO_PREFIX = 'shelfi-auto-';
/** Nazwa automatycznej kopii; Android może dopisać „ (1)”, gdy plik o tej nazwie już jest. */
const AUTO_NAME: Record<BackupKind, RegExp> = {
  full: /^shelfi-auto-\d{4}-\d{2}-\d{2}-\d{4}( \(\d+\))?\.json$/,
  short: /^shelfi-auto-\d{4}-\d{2}-\d{2}-\d{4}-skrocona( \(\d+\))?\.json$/,
};

const pad = (n: number) => String(n).padStart(2, '0');

/** `shelfi-auto-RRRR-MM-DD-GGMM.json` (skrócona z dopiskiem `-skrocona`) w czasie lokalnym – sortowanie po nazwie = sortowanie po dacie. */
export function autoBackupFileName(date: Date, kind: BackupKind = 'full'): string {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${AUTO_PREFIX}${day}-${pad(date.getHours())}${pad(date.getMinutes())}${kind === 'short' ? '-skrocona' : ''}.json`;
}

const startOfDay = (ts: number) => {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/**
 * Czy zrobić automatyczną kopię: włączona, folder wybrany, półka niepusta, kolekcja zmieniła się od ostatniej
 * kopii (dowolnej, także ręcznej) i minął okres – „codziennie” = ostatnia kopia była przed dzisiejszym dniem,
 * „co tydzień” = co najmniej 7 dni kalendarzowych temu.
 */
export function shouldAutoBackup(
  settings: AutoBackupSettings,
  backup: BackupState | null,
  stamp: CollectionStamp,
  now: number,
): boolean {
  if (!settings.enabled || !settings.folderUri || stamp.count === 0) return false;
  if (!backup) return true;
  const changed = backup.count !== stamp.count || stamp.lastChange > backup.lastChange;
  if (!changed) return false;
  // Pełne dni kalendarzowe (zaokrąglenie wyrównuje zmianę czasu letni/zimowy).
  const days = Math.round((startOfDay(now) - startOfDay(backup.at)) / DAY_MS);
  return days >= (settings.interval === 'day' ? 1 : 7);
}

/**
 * Automatyczne kopie do usunięcia: poza `keep` najnowszymi pełnymi i `keep` najnowszymi skróconymi. Rodzaje liczone
 * osobno, żeby skrócone nie wypchnęły ostatniej pełnej kopii z okładkami. Inne pliki w folderze zostają.
 */
export function filesToRotate(names: string[], keep: number): string[] {
  return Object.values(AUTO_NAME).flatMap((pattern) =>
    names
      .filter((n) => pattern.test(n))
      .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
      .slice(Math.max(keep, 1)),
  );
}
