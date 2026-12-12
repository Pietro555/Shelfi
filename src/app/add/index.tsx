import { router, Stack } from 'expo-router';
import { useState } from 'react';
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
  const goManual = () => router.push('/add/manual');

  const search = async () => {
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
    setState({ status: 'loading' });
    try {
      const results = await musicBrainz.searchReleases(code ? { barcode: code } : { text });
      setState({ status: 'done', results: sortCandidates(results) });
    } catch (e) {
      const offline = e instanceof NetworkError;
      setState({
        status: 'error',
        offline,
        message: offline
          ? 'Brak połączenia z internetem. Możesz dodać płytę ręcznie.'
          : `Wyszukiwanie nie powiodło się: ${e instanceof Error ? e.message : String(e)}`,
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
          <Pressable style={styles.primary} onPress={search} accessibilityRole="button">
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
