import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { barcodeOutcome } from '@/add/barcodeOutcome';
import { SearchResults } from '@/add/components/SearchResults';
import { ownedReleaseGroups } from '@/add/sameAlbum';
import { candidateKind, filterByKind, needsFuzzyRetry, rankCandidates, type KindFilter } from '@/add/searchRanking';
import { musicBrainz } from '@/add/services';
import { normalizeBarcode } from '@/barcode/normalize';
import { batchStore } from '@/batch/batchStore';
import { NetworkError, sortCandidates } from '@/musicbrainz/client';
import { useDb } from '@/db/DbProvider';
import type { ReleaseCandidate } from '@/musicbrainz/types';
import { findAlbumByBarcode } from '@/shelf/repository';
import { Chips } from '@/shelf/components/ShelfToolbar';
import type { ShelfItem } from '@/shelf/types';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { Text, TextInput } from '@/ui/Text';

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; results: ReleaseCandidate[]; total: number; similar?: boolean }
  | { status: 'error'; message: string; offline: boolean };

export default function AddScreen() {
  const styles = useThemedStyles(makeStyles);
  // `/add?barcode=…&scanId=…` – kod ze skanera (scanId odróżnia ponowny skan tego samego kodu): wyszukiwanie startuje od razu.
  // `/add?unmatched=…&batchItem=…` – z listy skanowania seryjnego: kod bez wyniku, wyszukiwanie po tytule,
  // a wybrane wydanie wraca na listę jako „znaleziono” (zamiast podglądu).
  const params = useLocalSearchParams<{ barcode?: string; scanId?: string; unmatched?: string; batchItem?: string }>();
  const batchItem = params.batchItem;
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
  // Kod, którego nie ma w MusicBrainz (częste przy edycjach specjalnych): dopisywany do wydania znalezionego po tytule.
  const [unmatchedCode, setUnmatchedCode] = useState<string | null>(params.unmatched ?? null);
  const [kind, setKind] = useState<KindFilter>('ALL');
  const manualCode = searchedCode ?? unmatchedCode;
  // Grupy wydań z półki do znaczka „Masz ten album”; liczone na nowo przy każdym wyniku wyszukiwania.
  const results = state.status === 'done' ? state.results : null;
  const ownedGroups = useMemo(() => (results ? ownedReleaseGroups(db) : undefined), [db, results]);
  const goManual = () =>
    batchItem && unmatchedCode
      ? router.push({ pathname: '/add/manual', params: { barcode: unmatchedCode, batchItem } })
      : manualCode
        ? router.push({ pathname: '/add/manual', params: { barcode: manualCode } })
        : router.push('/add/manual');
  const openRelease = (mbid: string) => {
    if (batchItem) {
      const candidate = state.status === 'done' ? state.results.find((r) => r.mbid === mbid) : undefined;
      if (candidate) {
        batchStore.set(batchItem, { status: 'found', candidate });
        router.back();
      }
      return;
    }
    router.push({
      pathname: '/add/release/[mbid]',
      params: !searchedCode && unmatchedCode ? { mbid, barcode: unmatchedCode } : { mbid },
    });
  };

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
    // Kod bez spacji i myślników – w takiej postaci trafia na półkę.
    const cleanCode = code ? (normalizeBarcode(code)?.[0] ?? code) : null;
    setOnShelf(shelfHit);
    setSearchedCode(cleanCode);
    setState({ status: 'loading' });
    try {
      let { results: found, total } = await musicBrainz.searchReleasesPage(code ? { barcode: code } : { text });
      if (id !== requestId.current) {
        return;
      }
      // Literówka: żaden wynik nie ma wszystkich słów – drugie zapytanie z tolerancją. Gdy się nie uda albo
      // nic nie zwróci, zostają wyniki pierwszego.
      let similar = false;
      if (!code && needsFuzzyRetry(text, found)) {
        try {
          const fuzzy = await musicBrainz.searchReleasesPage({ text, fuzzy: true });
          if (id !== requestId.current) {
            return;
          }
          if (fuzzy.results.length > 0) {
            ({ results: found, total } = fuzzy);
            similar = true;
          }
        } catch {
          // Zostają wyniki pierwszego zapytania.
        }
        if (id !== requestId.current) {
          return;
        }
      }
      const results = code ? sortCandidates(found) : rankCandidates(text, found);
      setState({ status: 'done', results, total, similar });
      if (code) {
        setUnmatchedCode(results.length === 0 ? cleanCode : null);
      }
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
          ? e.busy
            ? `MusicBrainz jest teraz przeciążony. Spróbuj ponownie za chwilę albo dodaj płytę ręcznie.\n(${detail})`
            : `Nie udało się połączyć z MusicBrainz. Możesz dodać płytę ręcznie.\n(${detail})`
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
      <Stack.Screen options={{ title: batchItem ? 'Szukaj po tytule' : 'Dodaj płytę' }} />
      <View style={styles.form}>
        {batchItem ? null : (
          <>
            <Button label="Skanuj kod kreskowy" icon="barcode-outline" onPress={() => router.push('/add/scan')} />
            <Text style={styles.or}>albo wyszukaj</Text>
          </>
        )}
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
        />
        {batchItem ? null : (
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
          />
        )}
        <View style={styles.buttons}>
          <Pressable
            style={[styles.primary, state.status === 'loading' && styles.disabled]}
            onPress={() => search()}
            disabled={state.status === 'loading'}
            accessibilityRole="button"
          >
            <Text style={styles.primaryText}>Szukaj</Text>
          </Pressable>
          <Pressable
            style={styles.secondary}
            onPress={batchItem ? goManual : () => router.push('/add/manual')}
            accessibilityRole="button"
          >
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
      {unmatchedCode && state.status !== 'loading' ? (
        <Text style={styles.hint}>
          Tego kodu nie ma w MusicBrainz (częste przy edycjach specjalnych i limitowanych winylach). Wyszukaj płytę po
          tytule: kod {unmatchedCode} zostanie zapisany przy wybranym wydaniu, jeśli nie ma ono własnego.
        </Text>
      ) : null}
      {state.status === 'done' ? (
        <>
          {state.results.length > 0 ? (
            <View style={styles.kinds}>
              <Chips options={kindOptions(state.results)} selected={kind} onSelect={setKind} />
            </View>
          ) : null}
          {state.similar ? (
            <Text style={styles.hint}>Nie znaleziono dokładnie tych słów – pokazuję wyniki o podobnej pisowni.</Text>
          ) : null}
          {state.total > state.results.length ? (
            <Text style={styles.hint}>
              {`Pokazano ${state.results.length} najtrafniejszych z ${state.total} wydań.\nBrak Twojej płyty?\nDopisz artystę lub więcej słów.`}
            </Text>
          ) : null}
          <SearchResults
            results={filterByKind(state.results, kind)}
            ownedGroups={ownedGroups}
            onSelect={openRelease}
            onManual={goManual}
            manualLabel={manualCode ? 'Dodaj ręcznie z tym kodem' : 'Dodaj ręcznie'}
            emptyText={state.results.length > 0 && kind !== 'ALL' ? EMPTY_KIND[kind] : undefined}
          />
        </>
      ) : null}
    </View>
  );
}

const EMPTY_KIND = {
  CD: 'Brak płyt CD wśród wyników',
  VINYL: 'Brak winyli wśród wyników',
  OTHER: 'Brak innych nośników wśród wyników',
} as const;

/** Filtr nośnika z liczbą wyników przy każdej opcji. */
function kindOptions(results: ReleaseCandidate[]): { value: KindFilter; label: string }[] {
  const count = (k: Exclude<KindFilter, 'ALL'>) => results.filter((c) => candidateKind(c) === k).length;
  return [
    { value: 'ALL', label: `Wszystkie (${results.length})` },
    { value: 'CD', label: `CD (${count('CD')})` },
    { value: 'VINYL', label: `Winyle (${count('VINYL')})` },
    { value: 'OTHER', label: `Inne (${count('OTHER')})` },
  ];
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    container: { flex: 1 },
    form: { padding: 12, gap: 8 },
    buttons: { flexDirection: 'row', gap: 8 },
    primary: {
      flexGrow: 1,
      minHeight: 48,
      paddingVertical: 12,
      paddingHorizontal: 20,
      borderRadius: t.radius.m,
      backgroundColor: t.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disabled: { opacity: 0.5 },
    primaryText: { color: t.colors.onPrimary, fontWeight: '600', fontSize: 16 },
    secondary: {
      minHeight: 48,
      paddingVertical: 12,
      paddingHorizontal: 20,
      borderRadius: t.radius.m,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    onShelf: {
      marginHorizontal: 12,
      padding: 12,
      gap: 8,
      borderRadius: t.radius.m,
      backgroundColor: t.colors.warningBg,
      alignItems: 'center',
    },
    onShelfText: { textAlign: 'center', fontWeight: '600', color: t.colors.warningText },
    or: { textAlign: 'center', color: t.colors.textMuted, fontSize: 13, marginVertical: 4 },
    spinner: { marginTop: 24 },
    kinds: { paddingHorizontal: 12, paddingBottom: 8 },
    hint: { marginHorizontal: 12, marginBottom: 8, color: t.colors.textMuted, fontSize: 13 },
    message: { padding: 16 },
    messageText: { textAlign: 'center', color: t.colors.textMuted },
  });
