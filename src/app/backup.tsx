import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { fetchBioForArtist } from '@/add/services';
import { APP_VERSION } from '@/appVersion';
import { fillMissingArtistImages } from '@/artistBio/fillMissingImages';
import { fillReportMessage } from '@/artistBio/fillReportMessage';
import { readImageBase64, saveBackupToFolder, saveImageBase64, writeBackupFile } from '@/backup/backupFiles';
import { exportBackup } from '@/backup/exportBackup';
import { importBackup, type ImportMode } from '@/backup/importBackup';
import { BackupFormatError, parseBackup } from '@/backup/parseBackup';
import type { BackupV1 } from '@/backup/types';
import { deleteCoverFile, downloadImageFile } from '@/covers/coverFiles';
import { useDb } from '@/db/DbProvider';
import { listShelf } from '@/shelf/repository';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

type Busy = null | 'export' | 'save' | 'import' | 'images';

/** Kopia zapasowa: eksport kolekcji do pliku, import (scal/zastąp) i uzupełnianie zdjęć artystów. */
export default function BackupScreen() {
  const styles = useThemedStyles(makeStyles);
  const db = useDb();
  const [busy, setBusy] = useState<Busy>(null);
  const [message, setMessage] = useState<string | null>(null);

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
      if (result) setMessage(result);
    } catch (e) {
      setMessage(
        e instanceof BackupFormatError ? e.message : `Coś poszło nie tak: ${e instanceof Error ? e.message : e}`,
      );
    } finally {
      setBusy(null);
    }
  };

  const exportCollection = () =>
    run('export', async () => {
      const backup = await exportBackup(db, readImageBase64);
      const file = writeBackupFile(JSON.stringify(backup), new Date());
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Zapisz kopię Shelfi' });
      return `Eksport gotowy. Płyty w kopii: ${backup.albums.length}.`;
    });

  const saveToPhone = () =>
    run('save', async () => {
      const backup = await exportBackup(db, readImageBase64);
      const uri = await saveBackupToFolder(JSON.stringify(backup), new Date());
      if (!uri) {
        return null;
      }
      return `Kopia zapisana na telefonie (${decodeURIComponent(uri.split('/').pop() ?? '')}). Płyty w kopii: ${backup.albums.length}.`;
    });

  const doImport = (backup: BackupV1, mode: ImportMode) =>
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

  const confirmReplace = (backup: BackupV1) => {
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

  const fillImages = () =>
    run('images', async () => {
      const report = await fillMissingArtistImages(db, {
        fetchBio: fetchBioForArtist,
        download: (url) => downloadImageFile(url, 'artist'),
      });
      return fillReportMessage(report);
    });

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Kopia zapasowa' }} />

      <Text style={styles.section}>Eksport</Text>
      <Text style={styles.text}>
        Cała kolekcja z okładkami w jednym pliku. „Zapisz na telefonie” pozwala wybrać folder (np. Pobrane),
        „Udostępnij” wysyła plik na Dysk Google, mailem albo na inny telefon.
      </Text>
      <Action label="Zapisz na telefonie" busy={busy === 'save'} disabled={busy !== null} onPress={saveToPhone} />
      <Action label="Udostępnij kopię" busy={busy === 'export'} disabled={busy !== null} onPress={exportCollection} />

      <Text style={styles.section}>Import</Text>
      <Text style={styles.text}>Wczytaj plik kopii. „Scal” dodaje brakujące płyty, „Zastąp” podmienia całą półkę.</Text>
      <Action label="Importuj z pliku" busy={busy === 'import'} disabled={busy !== null} onPress={importCollection} />

      <Text style={styles.section}>Zdjęcia artystów</Text>
      <Text style={styles.text}>
        Pobiera z Wikipedii zdjęcia artystów, którzy jeszcze ich nie mają (wymaga internetu).
      </Text>
      <Action
        label="Pobierz brakujące zdjęcia artystów"
        busy={busy === 'images'}
        disabled={busy !== null}
        onPress={fillImages}
      />

      {message ? <Text style={styles.message}>{message}</Text> : null}

      <Text style={styles.version}>Shelfi {APP_VERSION}</Text>
    </ScrollView>
  );
}

function Action({
  label,
  busy,
  disabled,
  onPress,
}: {
  label: string;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      style={[styles.button, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
    >
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{label}</Text>}
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: 16, gap: 8 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
    section: { fontSize: 18, fontWeight: '600', marginTop: 16 },
    text: { color: t.colors.textMuted },
    button: { padding: 14, borderRadius: 8, backgroundColor: t.colors.primary, alignItems: 'center', minHeight: 48 },
    disabled: { opacity: 0.5 },
    buttonText: { color: t.colors.onPrimary, fontWeight: '700' },
    version: { marginTop: 32, color: t.colors.textMuted, textAlign: 'center' },
    message: { marginTop: 16, padding: 12, borderRadius: 8, backgroundColor: t.colors.surfaceAlt, textAlign: 'center' },
  });
