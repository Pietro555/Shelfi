import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { SearchResults } from '@/add/components/SearchResults';
import { musicBrainz } from '@/add/services';
import { NetworkError } from '@/musicbrainz/client';
import { OfflineError } from '@/offline/offlineMode';
import type { ReleaseCandidate } from '@/musicbrainz/types';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

type State =
  | { status: 'loading' }
  | { status: 'done'; results: ReleaseCandidate[] }
  | { status: 'error'; message: string };

/**
 * Wybór wydania brakującego albumu z ekranu artysty (`group` = grupa wydań MusicBrainz).
 * Jedno wydanie – od razu podgląd; po dodaniu podgląd wraca do artysty (`artist`).
 */
export default function ChooseEditionScreen() {
  const styles = useThemedStyles(makeStyles);
  const { group, title, artist } = useLocalSearchParams<{ group: string; title?: string; artist?: string }>();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  const openRelease = useCallback(
    (mbid: string, replace = false) => {
      const href = { pathname: '/add/release/[mbid]', params: artist ? { mbid, artist } : { mbid } } as const;
      if (replace) router.replace(href);
      else router.push(href);
    },
    [artist],
  );

  useEffect(() => {
    let active = true;
    musicBrainz.browseGroupReleases(group).then(
      (results) => {
        if (!active) return;
        setState({ status: 'done', results });
        // Jedno wydanie to nie wybór: prosto do podglądu (powrót z podglądu wraca do artysty).
        if (results.length === 1) openRelease(results[0].mbid, true);
      },
      (e: unknown) => {
        if (!active) return;
        const detail = e instanceof Error ? e.message : String(e);
        setState({
          status: 'error',
          message:
            e instanceof OfflineError
              ? e.message
              : e instanceof NetworkError
                ? `Nie udało się połączyć z MusicBrainz.\n(${detail})`
                : `Nie udało się pobrać wydań: ${detail}`,
        });
      },
    );
    return () => {
      active = false;
    };
  }, [group, attempt, openRelease]);

  const retry = () => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: title ?? 'Wybierz wydanie' }} />
      {state.status === 'loading' ? (
        <View style={styles.center}>
          <ActivityIndicator />
          <Text style={styles.muted}>Pobieram wydania albumu…</Text>
        </View>
      ) : null}
      {state.status === 'error' ? (
        <View style={styles.center}>
          <Text style={styles.error}>{state.message}</Text>
          <Button label="Spróbuj ponownie" icon="refresh" variant="secondary" onPress={retry} />
        </View>
      ) : null}
      {state.status === 'done' ? (
        <>
          {state.results.length > 1 ? (
            <Text style={styles.hint}>Wybierz wydanie, które masz ({state.results.length}).</Text>
          ) : null}
          <SearchResults
            results={state.results}
            onSelect={(mbid) => openRelease(mbid)}
            onManual={() => router.push('/add/manual')}
            emptyText="MusicBrainz nie ma wydań tego albumu"
          />
        </>
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    container: { flex: 1 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
    muted: { color: t.colors.textMuted },
    error: { textAlign: 'center' },
    hint: { color: t.colors.textMuted, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4 },
  });
