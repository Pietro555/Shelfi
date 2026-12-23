import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { AutoBackupCard, formatBackupTime } from '@/autoBackup/AutoBackupCard';
import { pickAutoBackupFolder, runDeviceAutoBackup } from '@/autoBackup/autoBackupNative';
import { safName } from '@/autoBackup/safNames';
import { fileReader, saveBackupToFolder, saveImageBase64, writeBackupFile } from '@/backup/backupFiles';
import { importBackup, type ImportMode } from '@/backup/importBackup';
import { BackupFormatError } from '@/backup/parseBackup';
import { inspectBackup, type BackupSummary, type OpenBackup } from '@/backup/readBackup';
import { deleteSafetyCopy, findSafetyCopy, writeSafetyCopy } from '@/backup/safetyCopy';
import { deleteCoverFile } from '@/covers/coverFiles';
import { refreshBackupReminder } from '@/backupReminder/notifications';
import { recordBackup } from '@/backupReminder/reminderStorage';
import { reminderStore } from '@/backupReminder/reminderStore';
import { useDb } from '@/db/DbProvider';
import { listShelf } from '@/shelf/repository';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { ActionMessage, textFor, type ActionResult } from '@/ui/ActionMessage';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

type Action = 'export' | 'save' | 'import' | 'undo';
type Busy = null | Action;

const percent = (fraction: number) => `${Math.floor(fraction * 100)}%`;
const megabytes = (bytes: number) =>
  `${Math.max(0.1, bytes / 1_000_000)
    .toFixed(1)
    .replace('.', ',')} MB`;

/** Kopia tymczasowa importowanego pliku (patrz `openPicked`). */
const importCache = () => new File(Paths.cache, 'shelfi-import.json');

/** Kopia zapasowa: eksport kolekcji do pliku i import (scal/zastąp). */
export default function BackupScreen() {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(16);
  const db = useDb();
  const [busy, setBusy] = useState<Busy>(null);
  const [message, setMessage] = useState<ActionResult<Action> | null>(null);
  /** Co się teraz dzieje przy imporcie, np. „Sprawdzam kopię… 40%”. */
  const [step, setStep] = useState<string | null>(null);
  /** Ostatnio wczytano skróconą kopię – brakujące obrazy trzeba pobrać. */
  const [imagesMissing, setImagesMissing] = useState(false);
  const [safety, setSafety] = useState(() => (Platform.OS === 'web' ? null : findSafetyCopy()));
  const store = useMemo(() => (Platform.OS === 'web' ? null : reminderStore()), []);

  if (Platform.OS === 'web') {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Kopia zapasowa' }} />
        <Text style={styles.text}>Kopia zapasowa działa w aplikacji na telefonie.</Text>
      </View>
    );
  }

  const run = async (kind: Exclude<Busy, null>, job: () => Promise<string | null>) => {
    setBusy(kind);
    setMessage(null);
    try {
      const result = await job();
      if (result) setMessage({ action: kind, text: result });
    } catch (e) {
      setMessage({
        action: kind,
        text: e instanceof BackupFormatError ? e.message : `Coś poszło nie tak: ${e instanceof Error ? e.message : e}`,
      });
    } finally {
      setBusy(null);
      setStep(null);
    }
  };

  // Kopia zrobiona: przypomnienie liczy zmiany od teraz.
  const backupDone = () => {
    const store = reminderStore();
    if (!store) return;
    recordBackup(store, db);
    void refreshBackupReminder(db, store);
  };

  const exportCollection = () =>
    run('export', async () => {
      const { file, count } = await writeBackupFile(db, new Date());
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Zapisz kopię Shelfi' });
      backupDone();
      return `Eksport gotowy. Płyty w kopii: ${count}.`;
    });

  const saveToPhone = () =>
    run('save', async () => {
      const saved = await saveBackupToFolder(db, new Date());
      if (!saved) {
        return null;
      }
      backupDone();
      return `Kopia zapisana na telefonie (${safName(saved.uri)}). Płyty w kopii: ${saved.count}.`;
    });

  const showProgress = (label: string) => {
    let shown = '';
    setStep(label);
    return (fraction: number) => {
      const next = `${label} ${percent(fraction)}`;
      if (next !== shown) setStep((shown = next));
    };
  };

  const doImport = (open: OpenBackup, { short }: BackupSummary, mode: ImportMode, action: Action = 'import') =>
    run(action, async () => {
      setImagesMissing(false);
      let safetyCopy: Awaited<ReturnType<typeof writeSafetyCopy>> | null = null;
      let result;
      try {
        if (mode === 'replace' && listShelf(db).length > 0) {
          setStep('Zapisuję obecną półkę…');
          safetyCopy = await writeSafetyCopy(db);
        }
        const files = { saveImage: saveImageBase64, deleteImage: deleteCoverFile };
        result = await importBackup(db, open, mode, files, showProgress('Wczytuję płyty…'));
      } catch (e) {
        safetyCopy?.discard();
        throw new Error(`${e instanceof Error ? e.message : e}. Półka bez zmian.`);
      }
      deleteCoverFile(importCache().uri);
      safetyCopy?.keep();
      setSafety(findSafetyCopy());
      result.removedImagePaths.forEach(deleteCoverFile);
      setImagesMissing(short && result.added > 0);
      return mode === 'merge'
        ? `Import zakończony. Dodane płyty: ${result.added}, pominięte (już na półce): ${result.skipped}.`
        : `Półka zastąpiona. Płyty z kopii: ${result.added}.`;
    });

  const confirmReplace = (open: OpenBackup, summary: BackupSummary) => {
    const current = listShelf(db).length;
    Alert.alert(
      `Zastąpić całą półkę (płyty: ${current})?`,
      'Obecne płyty zostaną zastąpione płytami z kopii. Shelfi zachowa poprzednią półkę, więc można do niej wrócić na tym ekranie.',
      [
        { text: 'Anuluj', style: 'cancel' },
        { text: 'Zastąp', style: 'destructive', onPress: () => doImport(open, summary, 'replace') },
      ],
    );
  };

  /** Otwarcie wybranego pliku; dostawca bez zwykłego dostępu (np. dysk w chmurze) – przez kopię tymczasową. */
  const openPicked = async (file: File): Promise<OpenBackup> => {
    try {
      const reader = fileReader(file);
      reader.close();
      if (reader.size) return () => fileReader(file);
    } catch {
      // niżej: kopia tymczasowa
    }
    const local = importCache();
    if (local.exists) local.delete();
    await file.copy(local);
    return () => fileReader(local);
  };

  const importCollection = () =>
    run('import', async () => {
      const picked = await File.pickFileAsync();
      if (picked.canceled || !picked.result) {
        return null;
      }
      const open = await openPicked(picked.result);
      const summary = await inspectBackup(open, showProgress('Sprawdzam kopię…'));
      Alert.alert(
        'Import kopii',
        `Płyty w kopii: ${summary.count}${summary.short ? ' (kopia skrócona, bez części okładek)' : ''}. Jak zaimportować?`,
        [
          { text: 'Anuluj', style: 'cancel' },
          { text: 'Zastąp', style: 'destructive', onPress: () => confirmReplace(open, summary) },
          { text: 'Scal', onPress: () => doImport(open, summary, 'merge') },
        ],
      );
      return null;
    });

  const undoReplace = () =>
    run('undo', async () => {
      const copy = findSafetyCopy();
      if (!copy) return null;
      const open = () => fileReader(copy.file);
      const summary = await inspectBackup(open, showProgress('Sprawdzam kopię…'));
      Alert.alert(
        'Przywrócić poprzednią półkę?',
        `Płyty w poprzedniej półce: ${summary.count}. Obecna półka zostanie zachowana na jej miejscu.`,
        [
          { text: 'Anuluj', style: 'cancel' },
          { text: 'Przywróć', onPress: () => doImport(open, summary, 'replace', 'undo') },
        ],
      );
      return null;
    });

  const removeSafety = () =>
    Alert.alert('Usunąć zachowaną półkę?', 'Nie będzie można wrócić do półki sprzed zastąpienia.', [
      { text: 'Anuluj', style: 'cancel' },
      {
        text: 'Usuń',
        style: 'destructive',
        onPress: () => {
          deleteSafetyCopy();
          setSafety(null);
        },
      },
    ]);

  return (
    <ScrollView contentContainerStyle={[styles.content, bottomPadding]}>
      <Stack.Screen options={{ title: 'Kopia zapasowa' }} />

      {store ? (
        <AutoBackupCard
          store={store}
          pickFolder={pickAutoBackupFolder}
          runNow={async () => {
            const result = await runDeviceAutoBackup(db, store, { force: true });
            if (result.kind === 'done') void refreshBackupReminder(db, store);
            return result;
          }}
        />
      ) : null}

      <View style={styles.card}>
        <Text style={styles.section}>Eksport</Text>
        <Text style={styles.text}>
          Pełna kopia: cała kolekcja z okładkami w jednym pliku. „Zapisz na telefonie” pozwala wybrać folder (np.
          Pobrane), „Udostępnij” wysyła plik na Dysk Google, mailem albo na inny telefon.
        </Text>
        <Button
          label="Zapisz na telefonie"
          icon="download-outline"
          busy={busy === 'save'}
          disabled={busy !== null}
          onPress={saveToPhone}
        />
        <ActionMessage text={textFor(message, 'save')} />
        <Button
          label="Udostępnij kopię"
          icon="share-social-outline"
          variant="secondary"
          busy={busy === 'export'}
          disabled={busy !== null}
          onPress={exportCollection}
        />
        <ActionMessage text={textFor(message, 'export')} />
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Import</Text>
        <Text style={styles.text}>
          Wczytaj plik kopii. „Scal” dodaje brakujące płyty, „Zastąp” podmienia całą półkę.
        </Text>
        <Button
          label="Importuj z pliku"
          icon="folder-open-outline"
          variant="secondary"
          busy={busy === 'import'}
          disabled={busy !== null}
          onPress={importCollection}
        />
        <ActionMessage text={busy === 'import' ? step : textFor(message, 'import')} />
        {imagesMissing && !busy ? (
          <>
            <Text style={styles.text}>To była kopia skrócona. Brakujące okładki i zdjęcia pobierzesz z internetu.</Text>
            <Button
              label="Pobierz brakujące obrazy"
              icon="cloud-download-outline"
              variant="secondary"
              onPress={() => router.push('/enrich')}
            />
          </>
        ) : null}
      </View>

      {safety ? (
        <View style={styles.card}>
          <Text style={styles.section}>Poprzednia półka</Text>
          <Text style={styles.text}>
            Półka sprzed ostatniego „Zastąp”{safety.at ? ` (${formatBackupTime(safety.at)})` : ''}. Zajmuje{' '}
            {megabytes(safety.bytes)}.
          </Text>
          <Button
            label="Przywróć poprzednią półkę"
            icon="arrow-undo-outline"
            variant="secondary"
            busy={busy === 'undo'}
            disabled={busy !== null}
            onPress={undoReplace}
          />
          <Button
            label="Usuń zachowaną półkę"
            icon="trash-outline"
            variant="secondary"
            disabled={busy !== null}
            onPress={removeSafety}
          />
          <ActionMessage text={busy === 'undo' ? step : textFor(message, 'undo')} />
        </View>
      ) : null}
    </ScrollView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: 16, gap: 12 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.l,
      borderWidth: 1,
      borderColor: t.colors.border,
      padding: 16,
      gap: 10,
    },
    section: { fontSize: 17, fontWeight: '700' },
    text: { color: t.colors.textMuted, lineHeight: 20 },
  });
