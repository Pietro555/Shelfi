import { Directory, File, Paths } from 'expo-file-system';

import { coversDir } from '@/covers/coverFiles';
import { withoutPendingFiles } from '@/shelf/pendingDelete';

import type { DiskFile } from './storageReport';

const BACKUP_FILE = /^shelfi-kopia-.*\.json$/;

function filesIn(dir: Directory, accept: (name: string) => boolean = () => true): DiskFile[] {
  if (!dir.exists) return [];
  return dir
    .list()
    .filter((entry): entry is File => entry instanceof File && accept(entry.name))
    .map((file) => ({ uri: file.uri, size: file.size ?? 0, modifiedAt: file.lastModified ?? null }));
}

/** Pliki w folderze obrazów (okładki, zdjęcia płyt i artystów), bez obrazów płyt, których usunięcie można jeszcze cofnąć. */
export function listImageFiles(): DiskFile[] {
  return withoutPendingFiles(filesIn(coversDir()));
}

/** Pliki kopii przygotowane do udostępnienia (`shelfi-kopia-*.json` w plikach tymczasowych). */
export function listBackupFiles(): DiskFile[] {
  return filesIn(Paths.cache, (name) => BACKUP_FILE.test(name));
}

/** Kasuje pliki; brakujące pomija. */
export function deleteFiles(uris: string[]): void {
  for (const uri of uris) {
    try {
      const file = new File(uri);
      if (file.exists) file.delete();
    } catch {
      // plik już nie istnieje albo jest zajęty – pomijamy
    }
  }
}

/** Wolne miejsce w telefonie w bajtach albo null, gdy system go nie podał. */
export function availableBytes(): number | null {
  try {
    return Paths.availableDiskSpace;
  } catch {
    return null;
  }
}
