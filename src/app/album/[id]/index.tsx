import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { useDbRefresh } from '@/db/useDbRefresh';
import { previewDeps } from '@/preview/services';
import { useTrackPreviews } from '@/preview/useTrackPreviews';
import { AlbumDetailsView } from '@/shelf/components/AlbumDetailsView';
import { deleteWithUndo } from '@/shelf/pendingDelete';
import { getAlbum, setFavorite } from '@/shelf/repository';
import type { AlbumDetails } from '@/shelf/types';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { HeaderIcon } from '@/ui/HeaderIcon';
import { Text } from '@/ui/Text';

export default function AlbumScreen() {
  const styles = useThemedStyles(makeStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const [album, setAlbum] = useState<AlbumDetails | null | undefined>(undefined);

  const previews = useTrackPreviews(album, previewDeps);
  const stopPreview = previews.stop;

  // Odświeżenie po powrocie z edycji; odsłuch milknie, gdy ekran płyty przestaje być widoczny.
  useFocusEffect(
    useCallback(() => {
      setAlbum(getAlbum(db, id));
      return stopPreview;
    }, [db, id, stopPreview]),
  );

  // Okładka, zdjęcia i opis dochodzą w tle po dodaniu z listy skanów – otwarta płyta pokazuje je od razu.
  useDbRefresh(useCallback(() => setAlbum((shown) => getAlbum(db, id) ?? shown), [db, id]));

  if (album === undefined) {
    return null;
  }
  if (!album) {
    return (
      <View style={styles.center}>
        <Text>Nie znaleziono albumu</Text>
      </View>
    );
  }

  const confirmDelete = () =>
    Alert.alert('Usunąć album z półki?', `${album.artistCredit} – ${album.title}`, [
      { text: 'Anuluj', style: 'cancel' },
      {
        text: 'Usuń',
        style: 'destructive',
        onPress: () => {
          deleteWithUndo(db, [album.id]);
          if (router.canGoBack()) router.back();
          else router.replace('/');
        },
      },
    ]);

  return (
    <>
      <Stack.Screen
        options={{
          title: album.title,
          headerRight: () => (
            <HeaderIcon
              icon="create-outline"
              label="Edytuj"
              onPress={() => router.push({ pathname: '/album/[id]/edit', params: { id: album.id } })}
            />
          ),
        }}
      />
      <AlbumDetailsView
        album={album}
        previews={previews}
        onDelete={confirmDelete}
        onToggleFavorite={(favorite) => {
          setFavorite(db, album.id, favorite);
          setAlbum(getAlbum(db, album.id));
        }}
        onArtistPress={() => router.push({ pathname: '/artist/[name]', params: { name: album.artistCredit } })}
      />
    </>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  });
