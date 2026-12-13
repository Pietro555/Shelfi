import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AlbumForm } from '@/add/components/AlbumForm';
import { albumToForm, formToEdit } from '@/add/formMapping';
import { deleteCoverFile, saveCoverFromDevice } from '@/covers/coverFiles';
import { useDb } from '@/db/DbProvider';
import { getAlbum, updateAlbum } from '@/shelf/repository';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

export default function EditAlbumScreen() {
  const styles = useThemedStyles(makeStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const album = useMemo(() => getAlbum(db, id), [db, id]);
  const initial = useMemo(() => (album ? albumToForm(album) : null), [album]);

  if (!album || !initial) {
    return (
      <View style={styles.center}>
        <Text>Nie znaleziono albumu</Text>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Edytuj album' }} />
      <AlbumForm
        initial={initial}
        submitLabel="Zapisz"
        artistEditable={album.source === 'MANUAL'}
        onSubmit={(values) => {
          let coverPath = album.coverPath;
          if (values.coverUri !== album.coverPath) {
            coverPath = values.coverUri ? saveCoverFromDevice(values.coverUri) : null;
            deleteCoverFile(album.coverPath);
          }
          const edit = formToEdit(values, coverPath);
          // Lista utworów bez zmian – nie nadpisujemy (zachowuje podział na płyty z MusicBrainz).
          if (values.tracksText === initial.tracksText) {
            delete edit.tracks;
          }
          updateAlbum(db, album.id, edit);
          router.back();
        }}
      />
    </>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  });
