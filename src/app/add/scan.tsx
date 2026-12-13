import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, Stack, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { createScanGate } from '@/barcode/scanGate';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

// Zoom expo-camera to ułamek 0–1 maksymalnego przybliżenia aparatu (Android: ułamek × maks. zoom), a maksimum
// nie jest dostępne w JS. Przyjmujemy typowe 8x, więc 2x/3x są przybliżone. Kod z bliska bywa nieostry
// (minimalna odległość ostrzenia), więc lepiej odsunąć płytę i przybliżyć.
const ASSUMED_MAX_ZOOM = 8;
const ZOOM_STEPS = [1, 2, 3] as const;
const zoomValue = (step: number) => (step === 1 ? 0 : step / ASSUMED_MAX_ZOOM);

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
        <Button label="Wpisz kod ręcznie" variant="secondary" icon="keypad-outline" onPress={typeCode} />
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
          <Button label="Zezwól" icon="camera-outline" onPress={requestPermission} />
        ) : (
          <Button
            label="Otwórz ustawienia"
            icon="settings-outline"
            onPress={() => Linking.openSettings().catch(() => {})}
          />
        )}
        <Button label="Wpisz kod ręcznie" variant="secondary" icon="keypad-outline" onPress={typeCode} />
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
        zoom={zoomValue(ZOOM_STEPS[zoomLevel])}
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
            style={[styles.overlayButton, styles.zoomButton]}
            onPress={() => setZoomLevel((z) => (z + 1) % ZOOM_STEPS.length)}
            accessibilityRole="button"
          >
            <Text style={styles.overlayButtonText}>{ZOOM_STEPS[zoomLevel]}x</Text>
          </Pressable>
          <Pressable
            style={[styles.overlayButton, styles.torchButton, torch && styles.torchOn]}
            onPress={() => setTorch((t) => !t)}
            accessibilityRole="switch"
            accessibilityState={{ checked: torch }}
          >
            <Text style={[styles.overlayButtonText, torch && styles.torchOnText]}>Latarka</Text>
          </Pressable>
          <Pressable style={[styles.overlayButton, styles.manualButton]} onPress={typeCode} accessibilityRole="button">
            <Text style={styles.overlayButtonText}>Wpisz kod ręcznie</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// Podgląd aparatu: ciemna nakładka niezależnie od motywu.
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  info: { textAlign: 'center', fontSize: 16 },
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
    justifyContent: 'center',
    gap: 12,
  },
  // Stałe szerokości: zmiana napisu albo stanu nie przesuwa przycisków.
  overlayButton: {
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  zoomButton: { width: 56 },
  torchButton: { width: 88 },
  manualButton: { width: 150 },
  torchOn: { backgroundColor: '#ffd54f', borderColor: '#ffd54f' },
  torchOnText: { color: '#000' },
  overlayButtonText: { color: '#fff', fontWeight: '600' },
});
