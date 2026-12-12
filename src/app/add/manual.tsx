import { router, Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { AlbumForm } from '@/add/components/AlbumForm';
import { formToNewAlbum } from '@/add/formMapping';
import { saveCoverFromDevice } from '@/covers/coverFiles';
import { useDb } from '@/db/DbProvider';
import { addAlbum } from '@/shelf/repository';

/** Ręczne dodanie płyty; `?barcode=…` gdy przyszliśmy z wyszukiwania po kodzie bez wyników. */
export default function ManualAddScreen() {
  const db = useDb();
  const { barcode } = useLocalSearchParams<{ barcode?: string }>();
  return (
    <>
      <Stack.Screen options={{ title: 'Dodaj ręcznie' }} />
      {barcode ? <Text style={styles.barcode}>Kod kreskowy: {barcode}</Text> : null}
      <AlbumForm
        submitLabel="Dodaj na półkę"
        onSubmit={(values) => {
          const coverPath = values.coverUri ? saveCoverFromDevice(values.coverUri) : null;
          addAlbum(db, formToNewAlbum(values, coverPath, barcode || null));
          router.dismissTo('/');
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  barcode: { paddingHorizontal: 16, paddingTop: 12, color: '#666' },
});
