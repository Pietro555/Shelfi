import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { databaseBytes } from '@/storage/databaseSize';
import { formatBytes } from '@/storage/formatBytes';
import { clearImages, clearMissingImages, listImageRefs, type ImageKind } from '@/storage/imageRefs';
import { availableBytes, deleteFiles, listBackupFiles, listImageFiles } from '@/storage/storageFiles';
import { buildStorageReport, type StorageReport } from '@/storage/storageReport';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { ActionMessage, textFor, type ActionResult } from '@/ui/ActionMessage';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

const IMAGE_ROWS: { kind: ImageKind; title: string; description: string; confirmTitle: string; extra: string }[] = [
  {
    kind: 'covers',
    title: 'Okładki płyt',
    description: 'Usuwa okładki płyt z MusicBrainz. Okładki płyt dodanych ręcznie zostają.',
    confirmTitle: 'Usunąć okładki płyt?',
    extra:
      'Okładki płyt dodanych ręcznie zostają. Własne zdjęcie okładki płyty z MusicBrainz po ponownym pobraniu ' +
      'zostanie zastąpione okładką z Cover Art Archive.',
  },
  {
    kind: 'discImages',
    title: 'Zdjęcia płyt',
    description: 'Zdjęcia samych płyt z Cover Art Archive. Bez nich płyta jest rysowana.',
    confirmTitle: 'Usunąć zdjęcia płyt?',
    extra: 'Bez zdjęcia płyta jest rysowana.',
  },
  {
    kind: 'artistImages',
    title: 'Zdjęcia artystów',
    description: 'Zdjęcia z Wikipedii. Usuwa tylko te, które da się pobrać ponownie.',
    confirmTitle: 'Usunąć zdjęcia artystów?',
    extra: 'Zdjęcia artystów spoza MusicBrainz zostają.',
  },
];

function loadReport(db: ReturnType<typeof useDb>): StorageReport {
  return buildStorageReport({
    refs: listImageRefs(db),
    imageFiles: listImageFiles(),
    backupFiles: listBackupFiles(),
    databaseBytes: databaseBytes(db),
  });
}

type Action = ImageKind | 'orphans' | 'backups' | 'missing';

const details = (count: number, bytes: number) => `${formatBytes(bytes)} · plików: ${count}`;

/** Pamięć: ile miejsca zajmują dane Shelfi i zwalnianie go per kategoria. */
export default function StorageScreen() {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(16);
  const db = useDb();
  const [report, setReport] = useState<StorageReport | null>(null);
  const [free, setFree] = useState<number | null>(null);
  const [message, setMessage] = useState<ActionResult<Action> | null>(null);

  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback((): StorageReport | null => {
    try {
      const next = loadReport(db);
      setReport(next);
      setFree(availableBytes());
      setError(null);
      return next;
    } catch (e) {
      setError(`Nie udało się policzyć pamięci: ${e instanceof Error ? e.message : e}`);
      return null;
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web') refresh();
    }, [refresh]),
  );

  if (Platform.OS === 'web') {
    return (
      <View style={styles.content}>
        <Text style={styles.text}>Zarządzanie pamięcią działa tylko w aplikacji na telefonie.</Text>
      </View>
    );
  }
  if (!report) {
    return error ? (
      <View style={styles.content}>
        <ActionMessage text={error} />
      </View>
    ) : null;
  }

  const freed = (before: StorageReport) => {
    const after = refresh();
    return formatBytes(Math.max(0, before.totalBytes - (after?.totalBytes ?? before.totalBytes)));
  };

  const clearKind = (kind: ImageKind) => {
    const before = report;
    deleteFiles(clearImages(db, kind));
    setMessage({
      action: kind,
      text: `Usunięto. Zwolniono ${freed(before)}. Pobierzesz je ponownie w „Uzupełnij dane płyt”.`,
    });
  };

  const confirmClear = (row: (typeof IMAGE_ROWS)[number]) => {
    const usage = report[row.kind];
    Alert.alert(
      row.confirmTitle,
      `Do usunięcia: ${usage.clearableCount}, zwolni ${formatBytes(usage.clearableBytes)}. ` +
        (usage.keptCount > 0 ? `Zostaje: ${usage.keptCount}. ` : '') +
        `Pobierzesz je ponownie w Ustawienia → „Uzupełnij dane płyt” (wymaga internetu). ${row.extra}`,
      [
        { text: 'Anuluj', style: 'cancel' },
        { text: 'Usuń', style: 'destructive', onPress: () => clearKind(row.kind) },
      ],
    );
  };

  /** Lista plików liczona na nowo tuż przed kasowaniem (ekran mógł być otwarty długo). */
  const clearFiles = (action: 'orphans' | 'backups', pick: (r: StorageReport) => string[]) => {
    const before = refresh();
    if (!before) return;
    deleteFiles(pick(before));
    setMessage({ action, text: `Usunięto. Zwolniono ${freed(before)}.` });
  };

  const repairMissing = () => {
    const current = refresh();
    if (!current) return;
    clearMissingImages(db, current.missing.paths);
    refresh();
    setMessage({
      action: 'missing',
      text:
        `Naprawiono: ${current.missing.count}. Okładki płyt z MusicBrainz pobierzesz ponownie ` +
        'w Ustawienia → „Uzupełnij dane płyt”.',
    });
  };

  const confirmRepair = () =>
    Alert.alert(
      'Naprawić brakujące pliki?',
      `Wpisy bez pliku: ${report.missing.count}. Zamiast pustego miejsca płyta pokaże zastępczy kafelek, ` +
        'a okładki i zdjęcia z MusicBrainz pobierzesz ponownie w „Uzupełnij dane płyt” (wymaga internetu).',
      [
        { text: 'Anuluj', style: 'cancel' },
        { text: 'Napraw', onPress: repairMissing },
      ],
    );

  return (
    <ScrollView contentContainerStyle={[styles.content, bottomPadding]}>
      <View style={styles.card}>
        <Text style={styles.total}>Shelfi zajmuje {formatBytes(report.totalBytes)}</Text>
        {free !== null ? <Text style={styles.text}>Wolne miejsce w telefonie: {formatBytes(free)}</Text> : null}
        <ActionMessage text={error} />
      </View>

      {IMAGE_ROWS.map((row) => {
        const usage = report[row.kind];
        return (
          <View key={row.kind} style={styles.card}>
            <Text style={styles.section}>{row.title}</Text>
            <Text style={styles.size}>{details(usage.count, usage.bytes)}</Text>
            <Text style={styles.text}>{row.description}</Text>
            <Button
              label="Usuń"
              icon="trash-outline"
              variant="danger"
              accessibilityLabel={`Usuń: ${row.title}`}
              disabled={usage.clearableCount === 0}
              onPress={() => confirmClear(row)}
            />
            <ActionMessage text={textFor(message, row.kind)} />
          </View>
        );
      })}

      <View style={styles.card}>
        <Text style={styles.section}>Nieużywane pliki</Text>
        <Text style={styles.size}>{details(report.orphans.count, report.orphans.bytes)}</Text>
        <Text style={styles.text}>
          Obrazy, których nie używa już żadna płyta ani artysta. Usunięcie nic nie zmienia na półce.
        </Text>
        <Button
          label="Usuń"
          icon="trash-outline"
          variant="danger"
          accessibilityLabel="Usuń: Nieużywane pliki"
          disabled={report.orphans.count === 0}
          onPress={() => clearFiles('orphans', (r) => r.orphans.uris)}
        />
        <ActionMessage text={textFor(message, 'orphans')} />
      </View>

      {report.missing.count > 0 || message?.action === 'missing' ? (
        <View style={styles.card}>
          <Text style={styles.section}>Brakujące pliki</Text>
          <Text style={styles.size}>Wpisy bez pliku: {report.missing.count}</Text>
          <Text style={styles.text}>
            Płyty i artyści, których obraz zniknął z telefonu. Na półce widać wtedy puste miejsce zamiast okładki.
          </Text>
          <Button
            label="Napraw"
            icon="build-outline"
            accessibilityLabel="Napraw: Brakujące pliki"
            disabled={report.missing.count === 0}
            onPress={confirmRepair}
          />
          <ActionMessage text={textFor(message, 'missing')} />
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.section}>Pliki kopii do udostępnienia</Text>
        <Text style={styles.size}>{details(report.backups.count, report.backups.bytes)}</Text>
        <Text style={styles.text}>
          Pliki przygotowane przez „Udostępnij kopię”. Kopie zapisane w folderze telefonu albo wysłane dalej zostają.
        </Text>
        <Button
          label="Usuń"
          icon="trash-outline"
          variant="danger"
          accessibilityLabel="Usuń: Pliki kopii do udostępnienia"
          disabled={report.backups.count === 0}
          onPress={() => clearFiles('backups', (r) => r.backups.uris)}
        />
        <ActionMessage text={textFor(message, 'backups')} />
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Baza danych</Text>
        <Text style={styles.size}>{formatBytes(report.databaseBytes)}</Text>
        <Text style={styles.text}>Płyty, utwory i opisy artystów. Tej części nie da się wyczyścić.</Text>
      </View>
    </ScrollView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: 16, gap: 12 },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.l,
      borderWidth: 1,
      borderColor: t.colors.border,
      padding: 16,
      gap: 8,
    },
    total: { fontSize: 20, fontWeight: '700' },
    section: { fontSize: 17, fontWeight: '700' },
    size: { fontSize: 15, fontWeight: '600' },
    text: { color: t.colors.textMuted, lineHeight: 20 },
  });
