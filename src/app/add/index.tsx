import { router, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { SearchResults } from '@/add/components/SearchResults';
import { musicBrainz } from '@/add/services';
import { normalizeBarcode } from '@/barcode/normalize';
import { NetworkError, sortCandidates } from '@/musicbrainz/client';
import type { ReleaseCandidate } from '@/musicbrainz/types';

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; results: ReleaseCandidate[] }
  | { status: 'error'; message: string; offline: boolean };

export default function AddScreen() {
  const [text, setText] = useState('');
  const [barcode, setBarcode] = useState('');
  const [state, setState] = useState<State>({ status: 'idle' });
  // Numer ostatniego wyszukiwania: odpowiedź starszego (np. Enter + „Szukaj”) nie nadpisze nowszej.
  const requestId = useRef(0);
  const goManual = () => router.push('/add/manual');

  const search = async () => {
    if (state.status === 'loading') {
      return;
    }
    const code = barcode.trim();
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
    setState({ status: 'loading' });
    try {
      const results = await musicBrainz.searchReleases(code ? { barcode: code } : { text });
      if (id === requestId.current) {
        setState({ status: 'done', results: sortCandidates(results) });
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

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'Dodaj płytę' }} />
      <View style={styles.form}>
        <TextInput
          accessibilityLabel="Tytuł lub artysta"
          placeholder="Tytuł lub artysta"
          value={text}
          onChangeText={(t) => {
            setText(t);
            if (t) setBarcode('');
          }}
          onSubmitEditing={search}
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
          onSubmitEditing={search}
          keyboardType="number-pad"
          style={styles.input}
        />
        <View style={styles.buttons}>
          <Pressable
            style={[styles.primary, state.status === 'loading' && styles.disabled]}
            onPress={search}
            disabled={state.status === 'loading'}
            accessibilityRole="button"
          >
            <Text style={styles.primaryText}>Szukaj</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={goManual} accessibilityRole="button">
            <Text>Dodaj ręcznie</Text>
          </Pressable>
        </View>
      </View>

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
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  form: { padding: 12, gap: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  buttons: { flexDirection: 'row', gap: 8 },
  primary: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#2f3b4c',
    alignItems: 'center',
  },
  disabled: { opacity: 0.5 },
  primaryText: { color: '#fff', fontWeight: '700' },
  secondary: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2f3b4c',
    alignItems: 'center',
  },
  spinner: { marginTop: 24 },
  message: { padding: 16 },
  messageText: { textAlign: 'center', color: '#666' },
});
