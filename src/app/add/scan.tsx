import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, Stack, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { createScanGate } from '@/barcode/scanGate';

// Zoom expo-camera to ułamek 0–1 maksymalnego przybliżenia (Android: ułamek × maks. zoom aparatu).
// Kod z bliska bywa nieostry (minimalna odległość ostrzenia), więc lepiej odsunąć płytę i przybliżyć.
const ZOOM_LEVELS = [0, 0.2, 0.4] as const;
const ZOOM_LABELS = ['Przybliż', 'Przybliż bardziej', 'Oddal'] as const;

/** Skaner kodów kreskowych płyt (EAN-13 / UPC-A). Po odczycie wraca do „Dodaj” z kodem do wyszukania. */
export default function ScanScreen() {
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(0);
  const isFocused = useIsFocused();
  const gate = useRef(createScanGate()).current;
  // Wraca do istniejącego „Dodaj” (bez dublowania ekranu w stosie) albo go otwiera.
  const typeCode = () => router.dismissTo('/add');

  // Hook czyta uprawnienie tylko raz; po powrocie z Ustawień trzeba je sprawdzić ponownie.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void getPermission();
      }
    });
    return () => sub.remove();
  }, [getPermission]);

  const title = <Stack.Screen options={{ title: 'Skanuj kod' }} />;

  if (Platform.OS === 'web') {
    return (
      <View style={styles.center}>
        {title}
        <Text style={styles.info}>Skanowanie działa w aplikacji na telefonie.</Text>
        <Pressable style={styles.secondary} onPress={typeCode} accessibilityRole="button">
          <Text>Wpisz kod ręcznie</Text>
        </Pressable>
      </View>
    );
  }

  if (!permission) {
    return (
      <View style={styles.center}>
        {title}
        <ActivityIndicator />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        {title}
        <Text style={styles.info}>Shelfi potrzebuje aparatu, aby odczytać kod kreskowy.</Text>
        {permission.canAskAgain ? (
          <Pressable style={styles.primary} onPress={requestPermission} accessibilityRole="button">
            <Text style={styles.primaryText}>Zezwól</Text>
          </Pressable>
        ) : (
          <Pressable style={styles.primary} onPress={() => Linking.openSettings()} accessibilityRole="button">
            <Text style={styles.primaryText}>Otwórz ustawienia</Text>
          </Pressable>
        )}
        <Pressable style={styles.secondary} onPress={typeCode} accessibilityRole="button">
          <Text>Wpisz kod ręcznie</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {title}
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        active={isFocused}
        enableTorch={torch}
        zoom={ZOOM_LEVELS[zoomLevel]}
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'upc_a'] }}
        onBarcodeScanned={({ data }) => {
          const code = gate.accept(data);
          if (code) {
            // Wraca do istniejącego ekranu „Dodaj” albo go otwiera (gdy skaner wywołano z półki).
            router.dismissTo({ pathname: '/add', params: { barcode: code, scanId: String(Date.now()) } });
          }
        }}
      />
      <View style={styles.overlay} pointerEvents="box-none">
        <View style={styles.frame} />
        <Text style={styles.hint}>Nakieruj aparat na kod kreskowy płyty</Text>
        <Text style={styles.subHint}>Nieostro? Odsuń płytę i przybliż.</Text>
        <View style={styles.actions}>
          <Pressable
            style={styles.overlayButton}
            onPress={() => setZoomLevel((z) => (z + 1) % ZOOM_LEVELS.length)}
            accessibilityRole="button"
          >
            <Text style={styles.overlayButtonText}>{ZOOM_LABELS[zoomLevel]}</Text>
          </Pressable>
          <Pressable style={styles.overlayButton} onPress={() => setTorch((t) => !t)} accessibilityRole="button">
            <Text style={styles.overlayButtonText}>{torch ? 'Wyłącz latarkę' : 'Latarka'}</Text>
          </Pressable>
          <Pressable style={styles.overlayButton} onPress={typeCode} accessibilityRole="button">
            <Text style={styles.overlayButtonText}>Wpisz kod ręcznie</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  info: { textAlign: 'center', fontSize: 16 },
  primary: { paddingVertical: 12, paddingHorizontal: 24, borderRadius: 8, backgroundColor: '#2f3b4c' },
  primaryText: { color: '#fff', fontWeight: '700' },
  secondary: { paddingVertical: 12, paddingHorizontal: 24, borderRadius: 8, borderWidth: 1, borderColor: '#2f3b4c' },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 16 },
  frame: { width: '80%', height: 160, borderWidth: 3, borderColor: '#fff', borderRadius: 12 },
  hint: { color: '#fff', fontSize: 16, textShadowColor: '#000', textShadowRadius: 4 },
  subHint: { color: '#fff', fontSize: 14, textShadowColor: '#000', textShadowRadius: 4 },
  actions: {
    position: 'absolute',
    bottom: 48,
    left: 12,
    right: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
  },
  overlayButton: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.6)' },
  overlayButtonText: { color: '#fff', fontWeight: '600' },
});
