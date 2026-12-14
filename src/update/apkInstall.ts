/** Pobranie APK nowej wersji do aplikacji i otwarcie instalatora Androida (bez przeglądarki). */

export interface DownloadProgress {
  bytesWritten: number;
  /** `-1`, gdy serwer nie podał rozmiaru. */
  totalBytes: number;
}

export interface ApkInstallerDeps {
  /** Usuwa wcześniej pobrane pliki aktualizacji. */
  clear(): void;
  /** Pobiera plik do folderu aktualizacji; zwraca jego `file://` URI. */
  download(url: string, fileName: string, onProgress: (p: DownloadProgress) => void): Promise<string>;
  /** `file://` → `content://` (FileProvider), żeby instalator mógł odczytać plik. */
  contentUri(fileUri: string): Promise<string>;
  /** Otwiera systemowy instalator dla pliku `content://`. */
  openInstaller(contentUri: string): Promise<void>;
}

export interface ApkInstaller {
  /** `onProgress`: 0..1 albo `null`, gdy rozmiar pliku nieznany. Błąd: `ApkInstallError`. */
  downloadAndInstall(url: string, version: string, onProgress: (p: number | null) => void): Promise<void>;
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

function tryClear(deps: ApkInstallerDeps): void {
  try {
    deps.clear();
  } catch {
    // stary plik zostanie usunięty przy następnej okazji
  }
}

export function createApkInstaller(deps: ApkInstallerDeps): ApkInstaller {
  return {
    async downloadAndInstall(url, version, onProgress) {
      tryClear(deps);
      const fileName = `shelfi-${version.replace(/[^0-9.]/g, '').replace(/^\.+/, '')}.apk`;
      onProgress(0);
      let fileUri: string;
      try {
        fileUri = await deps.download(url, fileName, (p) => onProgress(progressFraction(p)));
      } catch (e) {
        tryClear(deps);
        throw new ApkInstallError('download', e);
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
