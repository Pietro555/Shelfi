import { IMAGE_KINDS, type ImageKind, type ImageRef } from './imageRefs';

export interface DiskFile {
  uri: string;
  size: number;
  /** Czas ostatniej zmiany (ms) albo null, gdy nieznany. */
  modifiedAt?: number | null;
}

/** Plik bez odwołania młodszy niż to może właśnie być pobierany (podgląd płyty, dodawanie w tle). */
export const ORPHAN_MIN_AGE_MS = 24 * 60 * 60_000;

export interface CategoryUsage {
  count: number;
  bytes: number;
  /** Obrazy płyt/artystów z MusicBrainz, które usunięcie wyzeruje (i da się je pobrać ponownie). */
  clearableCount: number;
  /** Ile miejsca zwolni usunięcie (pliki, których nie używa nic innego). */
  clearableBytes: number;
  /** Obrazy, które zostają (płyty ręczne, artyści spoza MusicBrainz). */
  keptCount: number;
}

export interface FileGroup {
  count: number;
  bytes: number;
  uris: string[];
}

export interface StorageReport extends Record<ImageKind, CategoryUsage> {
  /** Pliki w folderze obrazów, do których baza się nie odwołuje. */
  orphans: FileGroup;
  /** Pliki kopii do udostępnienia w plikach tymczasowych. */
  backups: FileGroup;
  /** Ścieżki lokalne zapisane w bazie, których pliku nie ma na dysku (pusta okładka na półce). */
  missing: { count: number; paths: string[] };
  databaseBytes: number;
  totalBytes: number;
}

/** Nazwa pliku: ścieżki z bazy i z listy folderu mogą mieć inny prefiks (`file:/` i `file:///`). */
export function fileName(uri: string): string {
  return uri.slice(uri.lastIndexOf('/') + 1);
}

function group(files: DiskFile[]): FileGroup {
  return { count: files.length, bytes: files.reduce((s, f) => s + f.size, 0), uris: files.map((f) => f.uri) };
}

/** Zestawia odwołania z bazy z plikami na dysku. Każdy plik liczy się raz (kolejność: okładki, płyty, artyści). */
export function buildStorageReport(input: {
  refs: Record<ImageKind, ImageRef[]>;
  imageFiles: DiskFile[];
  backupFiles: DiskFile[];
  databaseBytes: number;
  now?: number;
}): StorageReport {
  const now = input.now ?? Date.now();
  const sizes = new Map(input.imageFiles.map((f) => [fileName(f.uri), f.size]));
  const counted = new Set<string>();
  const categories = {} as Record<ImageKind, CategoryUsage>;

  for (const kind of IMAGE_KINDS) {
    const usage: CategoryUsage = { count: 0, bytes: 0, clearableCount: 0, clearableBytes: 0, keptCount: 0 };
    for (const ref of input.refs[kind]) {
      const name = fileName(ref.path);
      const size = sizes.get(name);
      if (size === undefined || counted.has(name)) continue;
      counted.add(name);
      usage.count++;
      usage.bytes += size;
    }

    // Usuwanie działa na wierszach bazy (clearImages), a plik znika tylko, gdy nikt inny go nie używa.
    const clearable = new Set(input.refs[kind].filter((r) => r.clearable).map((r) => fileName(r.path)));
    const usedElsewhere = new Set(
      IMAGE_KINDS.flatMap((k) => input.refs[k].filter((r) => k !== kind || !r.clearable).map((r) => fileName(r.path))),
    );
    usage.clearableCount = clearable.size;
    for (const name of clearable) {
      if (!usedElsewhere.has(name)) usage.clearableBytes += sizes.get(name) ?? 0;
    }
    usage.keptCount = new Set(input.refs[kind].filter((r) => !r.clearable).map((r) => fileName(r.path))).size;
    categories[kind] = usage;
  }

  const orphans = group(
    input.imageFiles.filter(
      (f) => !counted.has(fileName(f.uri)) && (f.modifiedAt == null || now - f.modifiedAt >= ORPHAN_MIN_AGE_MS),
    ),
  );
  const backups = group(input.backupFiles);
  const missingPaths = [
    ...new Set(
      IMAGE_KINDS.flatMap((k) => input.refs[k].map((r) => r.path)).filter(
        (path) => path.startsWith('file:') && !sizes.has(fileName(path)),
      ),
    ),
  ];
  const imagesBytes = IMAGE_KINDS.reduce((s, k) => s + categories[k].bytes, 0);
  return {
    ...categories,
    orphans,
    backups,
    missing: { count: missingPaths.length, paths: missingPaths },
    databaseBytes: input.databaseBytes,
    totalBytes: imagesBytes + orphans.bytes + backups.bytes + input.databaseBytes,
  };
}
