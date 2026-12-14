/** Pobranie APK nowej wersji do aplikacji i otwarcie instalatora Androida (bez przeglądarki). */

import type { LatestRelease } from './githubRelease';
import { isNewerVersion } from './version';

export interface DownloadProgress {
  bytesWritten: number;
  /** `-1`, gdy serwer nie podał rozmiaru. */
  totalBytes: number;
}

export interface ApkInstallerDeps {
  /** Usuwa wcześniej pobrane pliki aktualizacji. */
  clear(): void;
  /** Pobrany plik o tej nazwie w folderze aktualizacji albo `null`, gdy go nie ma. */
  existing(fileName: string): { uri: string; size: number } | null;
  /** Pobiera plik do folderu aktualizacji; zwraca jego `file://` URI. */
  download(url: string, fileName: string, onProgress: (p: DownloadProgress) => void): Promise<string>;
  /** `file://` → `content://` (FileProvider), żeby instalator mógł odczytać plik. */
  contentUri(fileUri: string): Promise<string>;
  /** Otwiera systemowy instalator dla pliku `content://`. */
  openInstaller(contentUri: string): Promise<void>;
}

export interface ApkInstaller {
  /**
   * Kompletny plik tej wersji pobrany wcześniej (np. przy przerwanej instalacji) jest używany ponownie.
   * `onProgress`: 0..1 albo `null`, gdy rozmiar pliku nieznany. Błąd: `ApkInstallError`.
   */
  downloadAndInstall(release: LatestRelease, onProgress: (p: number | null) => void): Promise<void>;
}

export class ApkInstallError extends Error {
  constructor(
    readonly stage: 'download' | 'install',
    cause: unknown,
  ) {
    super(`${stage}: ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = 'ApkInstallError';
  }
}

/** Instalacja z aplikacji działa tylko w zainstalowanym APK (Expo Go nie ma uprawnienia) i dla pliku `.apk`. */
export function canInstallInApp(url: string, env: { os: string; isExpoGo: boolean }): boolean {
  return env.os === 'android' && !env.isExpoGo && url.startsWith('https://') && /\.apk$/i.test(url);
}

export function progressFraction(p: DownloadProgress): number | null {
  if (!(p.totalBytes > 0)) return null;
  return Math.min(1, Math.max(0, p.bytesWritten / p.totalBytes));
}

const UPDATE_FILE = /^shelfi-(\d+\.\d+\.\d+)\.apk$/;

export function updateFileName(version: string): string {
  return `shelfi-${version.replace(/[^0-9.]/g, '').replace(/^\.+/, '')}.apk`;
}

/** Plik w folderze aktualizacji do usunięcia: obcy albo dla wersji nie nowszej od zainstalowanej. */
export function isStaleUpdateFile(name: string, currentVersion: string): boolean {
  const m = UPDATE_FILE.exec(name);
  return !m || !isNewerVersion(m[1], currentVersion);
}

/** Pobrany plik, `null` gdy go nie ma, `undefined` gdy nie da się go odczytać. */
function existingFile(deps: ApkInstallerDeps, fileName: string): { uri: string; size: number } | null | undefined {
  try {
    return deps.existing(fileName);
  } catch {
    return undefined;
  }
}

function tryClear(deps: ApkInstallerDeps): void {
  try {
    deps.clear();
  } catch {
    // stary plik zostanie usunięty przy następnej okazji
  }
}

export function createApkInstaller(deps: ApkInstallerDeps): ApkInstaller {
  return {
    async downloadAndInstall({ url, version, size }, onProgress) {
      const fileName = updateFileName(version);
      const found = size ? existingFile(deps, fileName) : null;
      let fileUri: string;
      if (found && found.size === size) {
        fileUri = found.uri;
      } else {
        tryClear(deps);
        onProgress(0);
        try {
          fileUri = await deps.download(url, fileName, (p) => onProgress(progressFraction(p)));
          const saved = size ? existingFile(deps, fileName) : undefined;
          // `undefined`: nie da się sprawdzić – instalator Androida i tak odrzuci uszkodzony plik
          if (saved !== undefined && saved?.size !== size)
            throw new Error(`niepełny plik: ${saved?.size ?? 0}/${size}`);
        } catch (e) {
          tryClear(deps);
          throw new ApkInstallError('download', e);
        }
      }
      onProgress(1);
      try {
        await deps.openInstaller(await deps.contentUri(fileUri));
      } catch (e) {
        throw new ApkInstallError('install', e);
      }
    },
  };
}
