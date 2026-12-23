import { File, Paths } from 'expo-file-system';

import type { ShelfDb } from '@/db/types';

import { fillBackupFile } from './backupFiles';

const NAME = 'shelfi-przed-zastapieniem.json';
const NEW_NAME = 'shelfi-przed-zastapieniem-nowa.json';

/** Pełna kopia półki sprzed ostatniego „Zastąp”, trzymana w plikach aplikacji. */
export interface SafetyCopy {
  file: File;
  bytes: number;
  /** Czas zapisu (ms) albo `null`, gdy system go nie podał. */
  at: number | null;
}

export function findSafetyCopy(): SafetyCopy | null {
  const file = new File(Paths.document, NAME);
  return file.exists ? { file, bytes: file.size ?? 0, at: file.lastModified ?? null } : null;
}

export function deleteSafetyCopy(): void {
  const file = new File(Paths.document, NAME);
  if (file.exists) file.delete();
}

/**
 * Zapisuje obecną półkę przed zastąpieniem. Poprzednia kopia zostaje do `keep()` (po udanym imporcie), bo to właśnie
 * ona może być teraz wczytywana; po nieudanym imporcie `discard()` usuwa nową.
 */
export async function writeSafetyCopy(db: ShelfDb): Promise<{ keep: () => void; discard: () => void }> {
  const file = new File(Paths.document, NEW_NAME);
  if (file.exists) file.delete();
  file.create();
  await fillBackupFile(db, file, new Date());
  return {
    keep: () => {
      deleteSafetyCopy();
      file.rename(NAME);
    },
    discard: () => {
      if (file.exists) file.delete();
    },
  };
}
