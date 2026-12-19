import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, StyleSheet } from 'react-native';

import { AlbumForm } from '@/add/components/AlbumForm';
import { formToNewAlbum } from '@/add/formMapping';
import { deleteCoverFile, saveCoverFromDevice } from '@/covers/coverFiles';
import { withCoverFile } from '@/covers/withCoverFile';
import { useDb } from '@/db/DbProvider';
import { batchStore } from '@/batch/batchStore';
import { addAlbum, getAlbum } from '@/shelf/repository';
import { playSound } from '@/sound/playSound';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

/**
 * Ręczne dodanie płyty; `?barcode=…` gdy przyszliśmy z wyszukiwania po kodzie bez wyników, `&batchItem=…` gdy
 * z listy skanowania seryjnego (po zapisie pozycja jest „Dodano” i wracamy do listy).
 */
export default function ManualAddScreen() {
  const styles = useThemedStyles(makeStyles);
  const db = useDb();
  const { barcode, batchItem } = useLocalSearchParams<{ barcode?: string; batchItem?: string }>();
  return (
    <>
      <Stack.Screen options={{ title: 'Dodaj ręcznie' }} />
      {barcode ? <Text style={styles.barcode}>Kod kreskowy: {barcode}</Text> : null}
      <AlbumForm
        submitLabel="Dodaj na półkę"
        onSubmit={(values) => {
          let id: string;
          try {
            // Przy błędzie zapisu skopiowana okładka jest usuwana (bez osieroconego pliku).
            id = withCoverFile(
              { current: null, chosen: values.coverUri, save: saveCoverFromDevice, remove: deleteCoverFile },
              (coverPath) => addAlbum(db, formToNewAlbum(values, coverPath, barcode || null)),
            );
          } catch (e) {
            // Bez tego wyjątek z przycisku zamyka aplikację.
            Alert.alert('Nie udało się dodać płyty', e instanceof Error ? e.message : String(e));
            return;
          }
          playSound('added');
          if (batchItem) {
            const saved = getAlbum(db, id);
            batchStore.set(batchItem, {
              status: 'added',
              albumId: id,
              title: saved?.title ?? values.title,
              artistCredit: saved?.artistCredit,
            });
            // Na listę także wtedy, gdy po drodze było wyszukiwanie po tytule.
            router.dismissTo('/add/batch');
            return;
          }
          router.dismissTo('/');
        }}
      />
    </>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    barcode: { paddingHorizontal: 16, paddingTop: 12, color: t.colors.textMuted },
  });
