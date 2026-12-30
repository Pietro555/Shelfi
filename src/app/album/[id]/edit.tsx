import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AlbumForm } from '@/add/components/AlbumForm';
import { albumToForm, formToEdit } from '@/add/formMapping';
import { deleteCoverFile, saveCoverFromDevice } from '@/covers/coverFiles';
import { withCoverFile } from '@/covers/withCoverFile';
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
          let orphanedArtistImages: string[] = [];
          try {
            // Stara okładka jest usuwana dopiero po udanym zapisie; przy błędzie znika nowa kopia.
            withCoverFile(
              {
                current: album.coverPath,
                chosen: values.coverUri,
                save: saveCoverFromDevice,
                remove: deleteCoverFile,
              },
              (coverPath) => {
                const edit = formToEdit(values, coverPath);
                // Lista utworów bez zmian – nie nadpisujemy (zachowuje podział na płyty z MusicBrainz).
                if (values.tracksText === initial.tracksText) {
                  delete edit.tracks;
                }
                // Nietknięte pola wydania zostają (null = „nie sprawdzano” nie zmienia się w „brak danych”).
                if (values.catalogNumber === initial.catalogNumber) delete edit.catalogNumber;
                if (values.country === initial.country) delete edit.country;
                if (values.barcode === initial.barcode) delete edit.barcode;
                orphanedArtistImages = updateAlbum(db, album.id, edit);
              },
            );
          } catch (e) {
            Alert.alert('Nie udało się zapisać zmian', e instanceof Error ? e.message : String(e));
            return;
          }
          orphanedArtistImages.forEach(deleteCoverFile);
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
