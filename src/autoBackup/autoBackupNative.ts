import { Directory, File } from 'expo-file-system';

import { fillBackupFile, pickFolder } from '@/backup/backupFiles';
import type { ShelfDb } from '@/db/types';
import type { KeyValueStore } from '@/theme/themeStorage';

import { runAutoBackup, type AutoBackupFolder, type AutoBackupResult } from './runAutoBackup';
import { safName } from './safNames';

/** Folder SAF z zapamiętanym dostępem, otwarty po adresie z ustawień. */
function openSafFolder(uri: string): AutoBackupFolder<File> {
  const dir = new Directory(uri);
  return {
    createFile: (name, mime) => dir.createFile(name, mime),
    list: () =>
      dir
        .list()
        .filter((entry): entry is File => entry instanceof File)
        .map((file) => ({ name: safName(file.uri), delete: () => file.delete() })),
  };
}

/** Automatyczna kopia na telefonie (folder SAF, zapis po kawałku). */
export function runDeviceAutoBackup(
  db: ShelfDb,
  store: KeyValueStore,
  options?: { force?: boolean },
): Promise<AutoBackupResult> {
  return runAutoBackup(
    { db, store, openFolder: openSafFolder, nameOf: (file) => safName(file.uri), fill: fillBackupFile },
    options,
  );
}

/** Wybór folderu automatycznej kopii; adres albo `null` po anulowaniu. */
export async function pickAutoBackupFolder(): Promise<string | null> {
  const dir = await pickFolder();
  return dir?.uri ?? null;
}
