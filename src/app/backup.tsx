import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { AutoBackupCard } from '@/autoBackup/AutoBackupCard';
import { pickAutoBackupFolder, runDeviceAutoBackup } from '@/autoBackup/autoBackupNative';
import { safName } from '@/autoBackup/safNames';
import { saveBackupToFolder, saveImageBase64, writeBackupFile } from '@/backup/backupFiles';
import { importBackup, type ImportMode } from '@/backup/importBackup';
import { BackupFormatError, parseBackup } from '@/backup/parseBackup';
import type { Backup } from '@/backup/types';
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

type Action = 'export' | 'save' | 'import';
type Busy = null | Action;

/** Kopia zapasowa: eksport kolekcji do pliku i import (scal/zastąp). */
export default function BackupScreen() {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(16);
  const db = useDb();
  const [busy, setBusy] = useState<Busy>(null);
  const [message, setMessage] = useState<ActionResult<Action> | null>(null);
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

  const doImport = (backup: Backup, mode: ImportMode) =>
    run('import', async () => {
      // Import jest synchroniczny i potrafi trwać kilka sekund: najpierw pozwól wyrenderować spinner.
      await new Promise((r) => setTimeout(r, 50));
      let result;
      try {
        result = importBackup(db, backup, mode, { saveImage: saveImageBase64, deleteImage: deleteCoverFile });
      } catch (e) {
        throw new Error(`${e instanceof Error ? e.message : e}. Półka bez zmian.`);
      }
      result.removedImagePaths.forEach(deleteCoverFile);
      return mode === 'merge'
        ? `Import zakończony. Dodane płyty: ${result.added}, pominięte (już na półce): ${result.skipped}.`
        : `Półka zastąpiona. Płyty z kopii: ${result.added}.`;
    });

  const confirmReplace = (backup: Backup) => {
    const current = listShelf(db).length;
    Alert.alert(
      `Zastąpić całą półkę (płyty: ${current})?`,
      'Obecne płyty zostaną usunięte i zastąpione płytami z kopii. Tego nie da się cofnąć.',
      [
        { text: 'Anuluj', style: 'cancel' },
        { text: 'Zastąp', style: 'destructive', onPress: () => doImport(backup, 'replace') },
      ],
    );
  };

  const importCollection = () =>
    run('import', async () => {
      const picked = await File.pickFileAsync();
      if (picked.canceled || !picked.result) {
        return null;
      }
      const backup = parseBackup(await picked.result.text());
      Alert.alert('Import kopii', `Płyty w kopii: ${backup.albums.length}. Jak zaimportować?`, [
        { text: 'Anuluj', style: 'cancel' },
        { text: 'Zastąp', style: 'destructive', onPress: () => confirmReplace(backup) },
        { text: 'Scal', onPress: () => doImport(backup, 'merge') },
      ]);
      return null;
    });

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
          Cała kolekcja z okładkami w jednym pliku. „Zapisz na telefonie” pozwala wybrać folder (np. Pobrane),
          „Udostępnij” wysyła plik na Dysk Google, mailem albo na inny telefon.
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
        <ActionMessage text={textFor(message, 'import')} />
      </View>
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
