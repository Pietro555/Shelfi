import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, Stack, useIsFocused } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  // Przyciski nad paskiem nawigacji systemu (Android edge-to-edge).
  const insets = useSafeAreaInsets();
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
        <View style={[styles.actions, { bottom: 24 + insets.bottom }]}>
          <OverlayButton
            caption="Przybliż"
            label={`Przybliżenie ${ZOOM_STEPS[zoomLevel]}x`}
            onPress={() => setZoomLevel((z) => (z + 1) % ZOOM_STEPS.length)}
          >
            <Text style={styles.zoomText}>{ZOOM_STEPS[zoomLevel]}x</Text>
          </OverlayButton>
          <OverlayButton caption="Latarka" label="Latarka" checked={torch} onPress={() => setTorch((t) => !t)}>
            <Ionicons name={torch ? 'flashlight' : 'flashlight-outline'} size={24} color={torch ? '#000' : '#fff'} />
          </OverlayButton>
          <OverlayButton caption="Wpisz kod" label="Wpisz kod ręcznie" onPress={typeCode}>
            <Ionicons name="keypad-outline" size={24} color="#fff" />
          </OverlayButton>
        </View>
      </View>
    </View>
  );
}

/** Okrągły przycisk na podglądzie aparatu z krótkim podpisem; `checked` = przełącznik (latarka). */
function OverlayButton({
  caption,
  label,
  checked,
  onPress,
  children,
}: {
  caption: string;
  label: string;
  checked?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const isSwitch = checked !== undefined;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={isSwitch ? 'switch' : 'button'}
      accessibilityLabel={label}
      accessibilityState={isSwitch ? { checked } : undefined}
      style={({ pressed }) => [styles.overlayItem, pressed && styles.pressed]}
    >
      <View style={[styles.circle, checked && styles.circleOn]}>{children}</View>
      <Text style={styles.caption}>{caption}</Text>
    </Pressable>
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
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
  },
  // Stała szerokość: zmiana stanu nie przesuwa przycisków.
  overlayItem: { width: 84, alignItems: 'center', gap: 6 },
  pressed: { opacity: 0.7 },
  circle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  circleOn: { backgroundColor: '#ffd54f', borderColor: '#ffd54f' },
  zoomText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  caption: { color: '#fff', fontSize: 13, textShadowColor: '#000', textShadowRadius: 4 },
});
