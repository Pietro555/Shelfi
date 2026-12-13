import { router, Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet } from 'react-native';

import { AlbumForm } from '@/add/components/AlbumForm';
import { formToNewAlbum } from '@/add/formMapping';
import { saveCoverFromDevice } from '@/covers/coverFiles';
import { useDb } from '@/db/DbProvider';
import { batchStore } from '@/batch/batchStore';
import { addAlbum, getAlbum } from '@/shelf/repository';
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
          const coverPath = values.coverUri ? saveCoverFromDevice(values.coverUri) : null;
          const id = addAlbum(db, formToNewAlbum(values, coverPath, barcode || null));
          if (batchItem) {
            const saved = getAlbum(db, id);
            batchStore.set(batchItem, {
              status: 'added',
              albumId: id,
              title: saved?.title ?? values.title,
              artistCredit: saved?.artistCredit,
            });
            router.back();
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
