import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { deleteCoverFile } from '@/covers/coverFiles';
import { useDb } from '@/db/DbProvider';
import { useDevMode } from '@/devTools/devMode';
import { measureShelf, type Measurement } from '@/devTools/measure';
import { createTestCovers } from '@/devTools/testCovers';
import { addTestData, countTestData, removeTestData } from '@/devTools/testData';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { ActionMessage } from '@/ui/ActionMessage';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';
import { defaultKvStore } from '@/settings/kvStore';
import { forgetWhatsNewSeen } from '@/whatsNew/whatsNewState';

const BATCH = 500;

/** Narzędzia deweloperskie (Expo Go albo tryb deweloperski w APK): logi i pomiar, a tylko w Expo Go dane testowe. */
export default function DevToolsScreen() {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(16);
  const db = useDb();
  const [count, setCount] = useState(() => countTestData(db));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [whatsNewMessage, setWhatsNewMessage] = useState<string | null>(null);
  const [devMode, setDevMode] = useDevMode();
  // Stan z wejścia na ekran: wyłączenie trybu samo wraca na półkę, bez drugiego przekierowania.
  const [allowed] = useState(__DEV__ || devMode);
  const [broken, setBroken] = useState(false);
  const [results, setResults] = useState<Measurement[] | null>(null);

  if (!allowed) return <Redirect href="/" />;
  if (broken) throw new Error('Próbny błąd ekranu');

  const add = async () => {
    setBusy(true);
    setMessage('Tworzę okładki i płyty…');
    const started = Date.now();
    try {
      let covers: string[] = [];
      let coverError = '';
      try {
        if (Platform.OS !== 'web') covers = await createTestCovers(BATCH);
      } catch (e) {
        coverError = ` Bez okładek: ${e instanceof Error ? e.message : String(e)}`;
      }
      addTestData(db, BATCH, (i) => covers[i] ?? null);
      setCount(countTestData(db));
      setMessage(`Dodano ${BATCH} płyt testowych w ${((Date.now() - started) / 1000).toFixed(1)} s.${coverError}`);
    } catch (e) {
      setMessage(`Nie udało się: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    const files = removeTestData(db);
    files.forEach(deleteCoverFile);
    setCount(countTestData(db));
    setMessage(`Usunięto płyty testowe (plików: ${files.length}).`);
  };

  return (
    <ScrollView contentContainerStyle={[styles.content, bottomPadding]}>
      <View style={styles.card}>
        <Text style={styles.section}>Logi</Text>
        <Text style={styles.text}>Błędy, zapytania sieciowe i zdarzenia odtwarzacza z tego telefonu.</Text>
        <Button label="Logi" icon="document-text-outline" onPress={() => router.push('/logs')} />
        {devMode ? (
          <Button
            label="Wyłącz tryb deweloperski"
            icon="lock-closed-outline"
            variant="secondary"
            onPress={() => {
              setDevMode(false);
              router.dismissTo('/');
            }}
          />
        ) : null}
      </View>

      {__DEV__ ? (
        <View style={styles.card}>
          <Text style={styles.section}>Dane testowe</Text>
          <Text style={styles.text}>
            Płyty testowe na półce: {count}. Mają okładki 500×500 i 8–14 utworów. Rozpoznawane po mbid „test-”, więc
            usunięcie nie rusza Twoich płyt. Widoczne tylko w Expo Go.
          </Text>
          <Button label={`Dodaj ${BATCH} płyt testowych`} icon="add" disabled={busy} onPress={() => void add()} />
          <Button
            label="Usuń dane testowe"
            icon="trash-outline"
            variant="danger"
            disabled={busy || count === 0}
            onPress={remove}
          />
          <ActionMessage text={message} />
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.section}>Pomiar</Text>
        <Text style={styles.text}>Czasy najcięższych operacji na tym telefonie (w Expo Go wolniej niż w APK).</Text>
        <Button
          label="Zmierz"
          icon="speedometer-outline"
          disabled={busy}
          onPress={() => setResults(measureShelf(db))}
        />
        {results?.map((r) => (
          <Text key={r.label} style={styles.result}>
            {r.label}: {Math.round(r.ms)} ms{r.detail ? ` (${r.detail})` : ''}
          </Text>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Co nowego</Text>
        <Text style={styles.text}>
          Ekran pokazuje opis wersji z GitHub Releases. „Symuluj aktualizację” sprawia, że po ponownym uruchomieniu
          aplikacji (przy niepustej półce) okno otworzy się samo, jak po aktualizacji.
        </Text>
        <Button label="Pokaż Co nowego" icon="sparkles-outline" onPress={() => router.push('/whats-new')} />
        <Button
          label="Symuluj aktualizację"
          icon="refresh"
          variant="secondary"
          onPress={() => {
            const store = defaultKvStore();
            if (store) forgetWhatsNewSeen(store);
            setWhatsNewMessage('Zamknij i otwórz aplikację ponownie.');
          }}
        />
        <ActionMessage text={whatsNewMessage} />
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Ekran błędu</Text>
        <Text style={styles.text}>
          Wywołuje próbny błąd, żeby sprawdzić ekran błędu i wpis w logach. W Expo Go najpierw pojawia się komunikat
          deweloperski, który trzeba zamknąć.
        </Text>
        <Button label="Błąd ekranu" icon="bug-outline" variant="secondary" onPress={() => setBroken(true)} />
        <Button
          label="Błąd po stuknięciu"
          icon="bug-outline"
          variant="secondary"
          onPress={() => {
            // Z zegara, żeby błąd na pewno trafił do globalnej obsługi, jak nieobsłużony błąd w kodzie.
            setTimeout(() => {
              throw new Error('Próbny błąd po stuknięciu');
            }, 0);
          }}
        />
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
    section: { fontSize: 17, fontWeight: '700' },
    text: { color: t.colors.textMuted, lineHeight: 20 },
    result: { fontSize: 15, fontVariant: ['tabular-nums'] },
  });
