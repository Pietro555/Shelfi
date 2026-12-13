import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { barcodeOutcome } from '@/add/barcodeOutcome';
import { SearchResults } from '@/add/components/SearchResults';
import { musicBrainz } from '@/add/services';
import { normalizeBarcode } from '@/barcode/normalize';
import { NetworkError, sortCandidates } from '@/musicbrainz/client';
import { useDb } from '@/db/DbProvider';
import type { ReleaseCandidate } from '@/musicbrainz/types';
import { findAlbumByBarcode } from '@/shelf/repository';
import type { ShelfItem } from '@/shelf/types';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text, TextInput } from '@/ui/Text';

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; results: ReleaseCandidate[] }
  | { status: 'error'; message: string; offline: boolean };

export default function AddScreen() {
  const styles = useThemedStyles(makeStyles);
  // `/add?barcode=…&scanId=…` – kod ze skanera (scanId odróżnia ponowny skan tego samego kodu): wyszukiwanie startuje od razu.
  const params = useLocalSearchParams<{ barcode?: string; scanId?: string }>();
  const db = useDb();
  const [text, setText] = useState('');
  const [barcode, setBarcode] = useState(params.barcode ?? '');
  const [state, setState] = useState<State>({ status: 'idle' });
  // Płyta z tym kodem już na półce (sprawdzane lokalnie, działa offline).
  const [onShelf, setOnShelf] = useState<ShelfItem | null>(null);
  // Kod, dla którego szukano ostatnio – do ręcznego dodania „z tym kodem”.
  const [searchedCode, setSearchedCode] = useState<string | null>(null);
  // Numer ostatniego wyszukiwania: odpowiedź starszego (np. Enter + „Szukaj”) nie nadpisze nowszej.
  const requestId = useRef(0);
  const goManual = () =>
    searchedCode
      ? router.push({ pathname: '/add/manual', params: { barcode: searchedCode } })
      : router.push('/add/manual');

  const search = async (codeOverride?: string) => {
    if (state.status === 'loading') {
      return;
    }
    if (codeOverride !== undefined) {
      setText('');
      setBarcode(codeOverride);
    }
    const code = (codeOverride ?? barcode).trim();
    if (code && !normalizeBarcode(code)) {
      setState({
        status: 'error',
        message: 'Nieprawidłowy kod kreskowy (EAN-13 lub UPC-A).',
        offline: false,
      });
      return;
    }
    if (!code && !text.trim()) {
      return;
    }
    const id = ++requestId.current;
    const shelfHit = code ? findAlbumByBarcode(db, code) : null;
    setOnShelf(shelfHit);
    setSearchedCode(code || null);
    setState({ status: 'loading' });
    try {
      const results = sortCandidates(await musicBrainz.searchReleases(code ? { barcode: code } : { text }));
      if (id !== requestId.current) {
        return;
      }
      setState({ status: 'done', results });
      const outcome = code ? barcodeOutcome(results) : null;
      // Jedno wydanie to nie wybór: prosto do podglądu. Chyba że płyta już jest na półce – wtedy zostaje komunikat.
      if (outcome?.kind === 'single' && !shelfHit) {
        router.push({ pathname: '/add/release/[mbid]', params: { mbid: outcome.mbid } });
      }
    } catch (e) {
      if (id !== requestId.current) {
        return;
      }
      const offline = e instanceof NetworkError;
      const detail = e instanceof Error ? e.message : String(e);
      setState({
        status: 'error',
        offline,
        message: offline
          ? `Nie udało się połączyć z MusicBrainz. Możesz dodać płytę ręcznie.\n(${detail})`
          : `Wyszukiwanie nie powiodło się: ${detail}`,
      });
    }
  };

  // Po wyjściu z ekranu odpowiedź trwającego wyszukiwania jest ignorowana (bez otwierania podglądu nad półką).
  useEffect(
    () => () => {
      requestId.current += 1;
    },
    [],
  );

  // Kod ze skanera przychodzi parametrem trasy (zewnętrzne zdarzenie nawigacji), więc wyszukiwanie startuje
  // w efekcie, raz na każdy nowy kod. `search` celowo poza zależnościami.
  const scannedBarcode = params.barcode;
  const scanId = params.scanId;
  useEffect(() => {
    if (scannedBarcode) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void search(scannedBarcode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scannedBarcode, scanId]);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'Dodaj płytę' }} />
      <View style={styles.form}>
        <Pressable style={styles.primary} onPress={() => router.push('/add/scan')} accessibilityRole="button">
          <Text style={styles.primaryText}>Skanuj kod kreskowy</Text>
        </Pressable>
        <TextInput
          accessibilityLabel="Tytuł lub artysta"
          placeholder="Tytuł lub artysta"
          value={text}
          onChangeText={(t) => {
            setText(t);
            if (t) setBarcode('');
          }}
          onSubmitEditing={() => search()}
          returnKeyType="search"
          style={styles.input}
        />
        <TextInput
          accessibilityLabel="Kod kreskowy"
          placeholder="Kod kreskowy"
          value={barcode}
          onChangeText={(t) => {
            setBarcode(t);
            if (t) setText('');
          }}
          onSubmitEditing={() => search()}
          keyboardType="number-pad"
          style={styles.input}
        />
        <View style={styles.buttons}>
          <Pressable
            style={[styles.primary, state.status === 'loading' && styles.disabled]}
            onPress={() => search()}
            disabled={state.status === 'loading'}
            accessibilityRole="button"
          >
            <Text style={styles.primaryText}>Szukaj</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={() => router.push('/add/manual')} accessibilityRole="button">
            <Text>Dodaj ręcznie</Text>
          </Pressable>
        </View>
      </View>

      {onShelf ? (
        <View style={styles.onShelf}>
          <Text style={styles.onShelfText}>
            Ta płyta jest już na półce: {onShelf.title} – {onShelf.artistCredit}
          </Text>
          <Pressable
            style={styles.secondary}
            onPress={() => router.push({ pathname: '/album/[id]', params: { id: onShelf.id } })}
            accessibilityRole="button"
          >
            <Text>Pokaż</Text>
          </Pressable>
        </View>
      ) : null}

      {state.status === 'loading' ? <ActivityIndicator style={styles.spinner} /> : null}
      {state.status === 'error' ? (
        <View style={styles.message}>
          <Text style={styles.messageText}>{state.message}</Text>
        </View>
      ) : null}
      {state.status === 'done' ? (
        <SearchResults
          results={state.results}
          onSelect={(mbid) => router.push({ pathname: '/add/release/[mbid]', params: { mbid } })}
          onManual={goManual}
          manualLabel={searchedCode ? 'Dodaj ręcznie z tym kodem' : 'Dodaj ręcznie'}
        />
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    container: { flex: 1 },
    form: { padding: 12, gap: 8 },
    input: {
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: 6,
      paddingHorizontal: 10,
      paddingVertical: 8,
      backgroundColor: t.colors.surface,
    },
    buttons: { flexDirection: 'row', gap: 8 },
    primary: {
      flexGrow: 1,
      padding: 12,
      borderRadius: 8,
      backgroundColor: t.colors.primary,
      alignItems: 'center',
    },
    disabled: { opacity: 0.5 },
    primaryText: { color: t.colors.onPrimary, fontWeight: '700' },
    secondary: {
      padding: 12,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: t.colors.primary,
      alignItems: 'center',
    },
    onShelf: {
      marginHorizontal: 12,
      padding: 12,
      gap: 8,
      borderRadius: 8,
      backgroundColor: t.colors.warningBg,
      alignItems: 'center',
    },
    onShelfText: { textAlign: 'center', fontWeight: '600' },
    spinner: { marginTop: 24 },
    message: { padding: 16 },
    messageText: { textAlign: 'center', color: t.colors.textMuted },
  });
