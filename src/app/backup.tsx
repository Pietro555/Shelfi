import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { downloadDiscImage, fetchBioForArtist, findDiscImage, musicBrainz } from '@/add/services';
import { fillMissingArtistImages } from '@/artistBio/fillMissingImages';
import { fillReportMessage } from '@/artistBio/fillReportMessage';
import { readImageBase64, saveBackupToFolder, saveImageBase64, writeBackupFile } from '@/backup/backupFiles';
import { exportBackup } from '@/backup/exportBackup';
import { importBackup, type ImportMode } from '@/backup/importBackup';
import { BackupFormatError, parseBackup } from '@/backup/parseBackup';
import type { Backup } from '@/backup/types';
import { deleteCoverFile, downloadImageFile } from '@/covers/coverFiles';
import { discFillMessage, fillMissingDiscImages } from '@/disc/fillMissingDiscImages';
import { refreshBackupReminder } from '@/backupReminder/notifications';
import { recordBackup } from '@/backupReminder/reminderStorage';
import { reminderStore } from '@/backupReminder/reminderStore';
import { useDb } from '@/db/DbProvider';
import { detailsFillMessage, fillMissingDetails } from '@/details/fillMissingDetails';
import { listShelf } from '@/shelf/repository';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

type Busy = null | 'export' | 'save' | 'import' | 'images' | 'discs' | 'details';

/** Kopia zapasowa: eksport kolekcji do pliku, import (scal/zastąp) i uzupełnianie zdjęć artystów. */
export default function BackupScreen() {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(16);
  const db = useDb();
  const [busy, setBusy] = useState<Busy>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [detailsProgress, setDetailsProgress] = useState<string | null>(null);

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

  // Kopia zrobiona: przypomnienie liczy zmiany od teraz.
  const backupDone = () => {
    const store = reminderStore();
    if (!store) return;
    recordBackup(store, db);
    void refreshBackupReminder(db, store);
  };

  const exportCollection = () =>
    run('export', async () => {
      const backup = await exportBackup(db, readImageBase64);
      const file = writeBackupFile(JSON.stringify(backup), new Date());
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Zapisz kopię Shelfi' });
      backupDone();
      return `Eksport gotowy. Płyty w kopii: ${backup.albums.length}.`;
    });

  const saveToPhone = () =>
    run('save', async () => {
      const backup = await exportBackup(db, readImageBase64);
      const uri = await saveBackupToFolder(JSON.stringify(backup), new Date());
      if (!uri) {
        return null;
      }
      backupDone();
      return `Kopia zapisana na telefonie (${decodeURIComponent(uri.split('/').pop() ?? '')}). Płyty w kopii: ${backup.albums.length}.`;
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

  const fillImages = () =>
    run('images', async () => {
      const report = await fillMissingArtistImages(db, {
        fetchBio: fetchBioForArtist,
        download: (url) => downloadImageFile(url, 'artist'),
      });
      return fillReportMessage(report);
    });

  const fillDiscImages = () =>
    run('discs', async () => {
      const report = await fillMissingDiscImages(db, { findDiscImage, download: downloadDiscImage });
      return discFillMessage(report);
    });

  const fillDetails = () =>
    run('details', async () => {
      try {
        const report = await fillMissingDetails(
          db,
          {
            getReleaseDetails: musicBrainz.getReleaseDetails,
            getReleaseGroupGenres: musicBrainz.getReleaseGroupGenres,
          },
          (done, total) => setDetailsProgress(total > 0 ? `Uzupełniam ${done} z ${total}…` : null),
        );
        return detailsFillMessage(report);
      } finally {
        setDetailsProgress(null);
      }
    });

  return (
    <ScrollView contentContainerStyle={[styles.content, bottomPadding]}>
      <Stack.Screen options={{ title: 'Kopia zapasowa' }} />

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
        <Button
          label="Udostępnij kopię"
          icon="share-social-outline"
          variant="secondary"
          busy={busy === 'export'}
          disabled={busy !== null}
          onPress={exportCollection}
        />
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
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Zdjęcia artystów</Text>
        <Text style={styles.text}>
          Pobiera z Wikipedii zdjęcia artystów, którzy jeszcze ich nie mają (wymaga internetu).
        </Text>
        <Button
          label="Pobierz brakujące zdjęcia"
          icon="image-outline"
          variant="secondary"
          busy={busy === 'images'}
          disabled={busy !== null}
          onPress={fillImages}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Zdjęcia płyt</Text>
        <Text style={styles.text}>
          Pobiera z Cover Art Archive zdjęcia samych płyt (CD lub winylu), jeśli ktoś je tam dodał (wymaga internetu).
          Pozostałe płyty są rysowane.
        </Text>
        <Button
          label="Pobierz brakujące zdjęcia płyt"
          icon="disc-outline"
          variant="secondary"
          busy={busy === 'discs'}
          disabled={busy !== null}
          onPress={fillDiscImages}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Gatunki i linki</Text>
        <Text style={styles.text}>
          Pobiera z MusicBrainz gatunki oraz linki do Spotify i YouTube dla płyt, które ich jeszcze nie mają (wymaga
          internetu, ok. 2 s na płytę).
        </Text>
        <Button
          label="Uzupełnij gatunki i linki"
          icon="pricetags-outline"
          variant="secondary"
          busy={busy === 'details'}
          disabled={busy !== null}
          onPress={fillDetails}
        />
        {detailsProgress ? <Text style={styles.text}>{detailsProgress}</Text> : null}
      </View>

      {message ? <Text style={styles.message}>{message}</Text> : null}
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
    message: {
      padding: 12,
      borderRadius: t.radius.m,
      backgroundColor: t.colors.surfaceAlt,
      textAlign: 'center',
      overflow: 'hidden',
    },
  });
