import {
  ApkInstallError,
  canInstallInApp,
  createApkInstaller,
  isStaleUpdateFile,
  progressFraction,
  type ApkInstallerDeps,
} from '../apkInstall';

const URL = 'https://github.com/Pietro555/Shelfi/releases/download/v9.0.0/shelfi-9.0.0.apk';
const SIZE = 100;
const REL = { version: '9.0.0', url: URL, size: SIZE };

/** Udawany folder aktualizacji: `files` to nazwa → rozmiar. */
function fakeDeps(
  overrides: Partial<ApkInstallerDeps> = {},
  files: Record<string, number> = {},
): ApkInstallerDeps & { calls: string[]; files: Record<string, number> } {
  const calls: string[] = [];
  return {
    calls,
    files,
    clear: jest.fn(() => {
      calls.push('clear');
      for (const k of Object.keys(files)) delete files[k];
    }),
    existing: jest.fn((fileName: string) =>
      fileName in files ? { uri: 'file:///cache/updates/' + fileName, size: files[fileName] } : null,
    ),
    download: jest.fn(async (url: string, fileName: string, onProgress) => {
      calls.push(`download ${url} ${fileName}`);
      onProgress({ bytesWritten: 50, totalBytes: 100 });
      files[fileName] = SIZE;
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

describe('isStaleUpdateFile', () => {
  it('zostawia tylko pliki wersji nowszych od zainstalowanej', () => {
    expect(isStaleUpdateFile('shelfi-1.4.0.apk', '1.3.2')).toBe(false);
    expect(isStaleUpdateFile('shelfi-1.3.2.apk', '1.3.2')).toBe(true);
    expect(isStaleUpdateFile('shelfi-1.3.0.apk', '1.3.2')).toBe(true);
    expect(isStaleUpdateFile('inny.apk', '1.3.2')).toBe(true);
    expect(isStaleUpdateFile('shelfi-1.4.0.apk.tmp', '1.3.2')).toBe(true);
  });
});

describe('createApkInstaller', () => {
  it('czyści stare pliki, pobiera APK, zamienia na content:// i otwiera instalator', async () => {
    const deps = fakeDeps();
    const progress: (number | null)[] = [];
    await createApkInstaller(deps).downloadAndInstall(REL, (p) => progress.push(p));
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
      .downloadAndInstall(REL, () => {})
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
      .downloadAndInstall(REL, () => {})
      .catch((e: unknown) => e);
    expect((err as ApkInstallError).stage).toBe('install');
  });

  it('błąd zamiany na content:// to też etap „install”', async () => {
    const deps = fakeDeps({ contentUri: jest.fn().mockRejectedValue(new Error('x')) });
    const err = await createApkInstaller(deps)
      .downloadAndInstall(REL, () => {})
      .catch((e: unknown) => e);
    expect((err as ApkInstallError).stage).toBe('install');
  });

  it('nieudane czyszczenie przed pobraniem nie blokuje aktualizacji', async () => {
    const deps = fakeDeps({
      clear: jest.fn(() => {
        throw new Error('busy');
      }),
    });
    await expect(createApkInstaller(deps).downloadAndInstall(REL, () => {})).resolves.toBeUndefined();
    expect(deps.openInstaller).toHaveBeenCalled();
  });

  it('nazwa pliku tylko z cyfr i kropek wersji', async () => {
    const deps = fakeDeps();
    await createApkInstaller(deps).downloadAndInstall({ ...REL, version: '../9.0.0' }, () => {});
    expect(deps.download).toHaveBeenCalledWith(URL, 'shelfi-9.0.0.apk', expect.any(Function));
  });

  it('kompletny pobrany plik tej wersji: bez ponownego pobierania', async () => {
    const deps = fakeDeps({}, { 'shelfi-9.0.0.apk': SIZE });
    const progress: (number | null)[] = [];
    await createApkInstaller(deps).downloadAndInstall(REL, (p) => progress.push(p));
    expect(deps.calls).toEqual([
      'contentUri file:///cache/updates/shelfi-9.0.0.apk',
      'open content://shelfi/shelfi-9.0.0.apk',
    ]);
    expect(progress).toEqual([1]);
  });

  it('po nieudanej instalacji plik zostaje, a druga próba go używa', async () => {
    const openInstaller = jest.fn().mockRejectedValueOnce(new Error('No Activity found')).mockResolvedValue(undefined);
    const deps = fakeDeps({ openInstaller });
    const installer = createApkInstaller(deps);
    await expect(installer.downloadAndInstall(REL, () => {})).rejects.toBeInstanceOf(ApkInstallError);
    expect(deps.files).toEqual({ 'shelfi-9.0.0.apk': SIZE });
    await installer.downloadAndInstall(REL, () => {});
    expect(deps.download).toHaveBeenCalledTimes(1);
    expect(openInstaller).toHaveBeenCalledTimes(2);
  });

  it('niepełny plik (inny rozmiar) jest pobierany od nowa', async () => {
    const deps = fakeDeps({}, { 'shelfi-9.0.0.apk': 40 });
    await createApkInstaller(deps).downloadAndInstall(REL, () => {});
    expect(deps.calls.slice(0, 2)).toEqual(['clear', `download ${URL} shelfi-9.0.0.apk`]);
  });

  it('plik starszej wersji nie jest używany', async () => {
    const deps = fakeDeps({}, { 'shelfi-8.0.0.apk': SIZE });
    await createApkInstaller(deps).downloadAndInstall(REL, () => {});
    expect(deps.download).toHaveBeenCalled();
    expect(deps.files).toEqual({ 'shelfi-9.0.0.apk': SIZE });
  });

  it('bez znanego rozmiaru nie da się sprawdzić pliku – pobiera od nowa', async () => {
    const deps = fakeDeps({}, { 'shelfi-9.0.0.apk': SIZE });
    await createApkInstaller(deps).downloadAndInstall({ version: '9.0.0', url: URL }, () => {});
    expect(deps.download).toHaveBeenCalled();
  });

  it('pobrany plik o złym rozmiarze: błąd „download” i plik usunięty', async () => {
    const deps = fakeDeps();
    deps.download = jest.fn(async (_u: string, fileName: string) => {
      deps.files[fileName] = 10;
      return 'file:///cache/updates/' + fileName;
    });
    const err = await createApkInstaller(deps)
      .downloadAndInstall(REL, () => {})
      .catch((e: unknown) => e);
    expect((err as ApkInstallError).stage).toBe('download');
    expect(deps.openInstaller).not.toHaveBeenCalled();
    expect(deps.files).toEqual({});
  });

  it('błąd odczytu pliku nie blokuje aktualizacji (pobiera i instaluje)', async () => {
    const deps = fakeDeps({
      existing: jest.fn(() => {
        throw new Error('io');
      }),
    });
    await expect(createApkInstaller(deps).downloadAndInstall(REL, () => {})).resolves.toBeUndefined();
    expect(deps.download).toHaveBeenCalled();
    expect(deps.openInstaller).toHaveBeenCalled();
  });
});
