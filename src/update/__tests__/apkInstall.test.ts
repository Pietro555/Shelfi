import {
  ApkInstallError,
  canInstallInApp,
  createApkInstaller,
  progressFraction,
  type ApkInstallerDeps,
} from '../apkInstall';

const URL = 'https://github.com/Pietro555/Shelfi/releases/download/v9.0.0/shelfi-9.0.0.apk';

function fakeDeps(overrides: Partial<ApkInstallerDeps> = {}): ApkInstallerDeps & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    clear: jest.fn(() => {
      calls.push('clear');
    }),
    download: jest.fn(async (url: string, fileName: string, onProgress) => {
      calls.push(`download ${url} ${fileName}`);
      onProgress({ bytesWritten: 50, totalBytes: 100 });
      return 'file:///cache/updates/' + fileName;
    }),
    contentUri: jest.fn(async (uri: string) => {
      calls.push(`contentUri ${uri}`);
      return 'content://shelfi/' + uri.split('/').pop();
    }),
    openInstaller: jest.fn(async (uri: string) => {
      calls.push(`open ${uri}`);
    }),
    ...overrides,
  };
}

describe('canInstallInApp', () => {
  it('tylko Android poza Expo Go i tylko dla pliku .apk', () => {
    expect(canInstallInApp(URL, { os: 'android', isExpoGo: false })).toBe(true);
    expect(canInstallInApp(URL, { os: 'android', isExpoGo: true })).toBe(false);
    expect(canInstallInApp(URL, { os: 'ios', isExpoGo: false })).toBe(false);
    expect(canInstallInApp(URL, { os: 'web', isExpoGo: false })).toBe(false);
    expect(
      canInstallInApp('https://github.com/Pietro555/Shelfi/releases/tag/v9.0.0', { os: 'android', isExpoGo: false }),
    ).toBe(false);
  });

  it('wielkość liter w rozszerzeniu bez znaczenia, ale tylko https', () => {
    expect(canInstallInApp('https://x.test/Shelfi.APK', { os: 'android', isExpoGo: false })).toBe(true);
    expect(canInstallInApp('http://x.test/shelfi.apk', { os: 'android', isExpoGo: false })).toBe(false);
  });
});

describe('progressFraction', () => {
  it('ułamek 0..1 albo null, gdy rozmiar nieznany', () => {
    expect(progressFraction({ bytesWritten: 25, totalBytes: 100 })).toBe(0.25);
    expect(progressFraction({ bytesWritten: 25, totalBytes: -1 })).toBeNull();
    expect(progressFraction({ bytesWritten: 25, totalBytes: 0 })).toBeNull();
    expect(progressFraction({ bytesWritten: 150, totalBytes: 100 })).toBe(1);
  });
});

describe('createApkInstaller', () => {
  it('czyści stare pliki, pobiera APK, zamienia na content:// i otwiera instalator', async () => {
    const deps = fakeDeps();
    const progress: (number | null)[] = [];
    await createApkInstaller(deps).downloadAndInstall(URL, '9.0.0', (p) => progress.push(p));
    expect(deps.calls).toEqual([
      'clear',
      `download ${URL} shelfi-9.0.0.apk`,
      'contentUri file:///cache/updates/shelfi-9.0.0.apk',
      'open content://shelfi/shelfi-9.0.0.apk',
    ]);
    expect(progress).toEqual([0, 0.5, 1]);
  });

  it('błąd pobierania: ApkInstallError „download”, instalator się nie otwiera', async () => {
    const deps = fakeDeps({ download: jest.fn().mockRejectedValue(new Error('UnableToDownload 404')) });
    const err = await createApkInstaller(deps)
      .downloadAndInstall(URL, '9.0.0', () => {})
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApkInstallError);
    expect((err as ApkInstallError).stage).toBe('download');
    expect(deps.openInstaller).not.toHaveBeenCalled();
    // niepełny plik nie zostaje w pamięci telefonu
    expect(deps.clear).toHaveBeenCalledTimes(2);
  });

  it('błąd instalatora: ApkInstallError „install”', async () => {
    const deps = fakeDeps({ openInstaller: jest.fn().mockRejectedValue(new Error('No Activity found')) });
    const err = await createApkInstaller(deps)
      .downloadAndInstall(URL, '9.0.0', () => {})
      .catch((e: unknown) => e);
    expect((err as ApkInstallError).stage).toBe('install');
  });

  it('błąd zamiany na content:// to też etap „install”', async () => {
    const deps = fakeDeps({ contentUri: jest.fn().mockRejectedValue(new Error('x')) });
    const err = await createApkInstaller(deps)
      .downloadAndInstall(URL, '9.0.0', () => {})
      .catch((e: unknown) => e);
    expect((err as ApkInstallError).stage).toBe('install');
  });

  it('nieudane czyszczenie przed pobraniem nie blokuje aktualizacji', async () => {
    const deps = fakeDeps({
      clear: jest.fn(() => {
        throw new Error('busy');
      }),
    });
    await expect(createApkInstaller(deps).downloadAndInstall(URL, '9.0.0', () => {})).resolves.toBeUndefined();
    expect(deps.openInstaller).toHaveBeenCalled();
  });

  it('nazwa pliku tylko z cyfr i kropek wersji', async () => {
    const deps = fakeDeps();
    await createApkInstaller(deps).downloadAndInstall(URL, '../9.0.0', () => {});
    expect(deps.download).toHaveBeenCalledWith(URL, 'shelfi-9.0.0.apk', expect.any(Function));
  });
});
