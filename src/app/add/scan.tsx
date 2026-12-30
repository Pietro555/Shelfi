import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, Stack, useIsFocused } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { scanFeedback } from '@/barcode/scanFeedback';
import { createScanGate } from '@/barcode/scanGate';
import { batchStore, useBatchItems } from '@/batch/batchStore';
import { searchItem } from '@/batch/resolveItem';
import { resolveDeps } from '@/batch/services';
import { statusLabel } from '@/batch/statusLabel';
import { useDb } from '@/db/DbProvider';
import { useInternet } from '@/offline/internet';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

// Zoom expo-camera to ułamek 0–1 maksymalnego przybliżenia aparatu (Android: ułamek × maks. zoom), a maksimum
// nie jest dostępne w JS. Przyjmujemy typowe 8x, więc 2x/3x są przybliżone. Kod z bliska bywa nieostry
// (minimalna odległość ostrzenia), więc lepiej odsunąć płytę i przybliżyć.
const ASSUMED_MAX_ZOOM = 8;
const ZOOM_STEPS = [1, 2, 3] as const;
const zoomValue = (step: number) => (step === 1 ? 0 : step / ASSUMED_MAX_ZOOM);
/** Tryb seryjny: przerwa po odczycie, żeby ten sam kod nie wpadł od razu drugi raz, a płytę dało się zmienić. */
export const SERIAL_PAUSE_MS = 1500;
/** Ile ostatnich pozycji listy widać na podglądzie aparatu. */
const RECENT_COUNT = 3;

/** Uprzedzenie przed skanem, że kodu nie da się teraz wyszukać; `null` = internet jest. */
function internetWarning(internet: ReturnType<typeof useInternet>, serial: boolean): string | null {
  if (internet === 'ok') return null;
  if (internet === 'weak') return 'Internet może być niedostępny. Wyszukanie płyty może się nie udać.';
  const reason = internet === 'none' ? 'Brak internetu' : 'Tryb offline';
  return serial
    ? `${reason}: kody trafią na listę, a płyty wyszukasz później.`
    : `${reason}: po skanie sprawdzę tylko, czy płyta jest już na półce.`;
}

/**
 * Skaner kodów kreskowych płyt (EAN-13 / UPC-A). Po odczycie wraca do „Dodaj” z kodem do wyszukania, a w trybie
 * seryjnym dopisuje kod do listy (wyszukiwanie w tle) i skanuje dalej.
 */
export default function ScanScreen() {
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  // Przyciski nad paskiem nawigacji systemu (Android edge-to-edge).
  const insets = useSafeAreaInsets();
  const [zoomLevel, setZoomLevel] = useState(0);
  const isFocused = useIsFocused();
  const gate = useRef(createScanGate()).current;
  const db = useDb();
  const deps = useMemo(() => resolveDeps(db), [db]);
  const items = useBatchItems();
  // Niedokończona lista (np. po „Skanuj dalej”) – od razu tryb seryjny.
  const [serial, setSerial] = useState(() => batchStore.getSnapshot().length > 0);
  const warning = internetWarning(useInternet(), serial);
  const [notice, setNotice] = useState<string | null>(null);
  const pauseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (pauseTimer.current) clearTimeout(pauseTimer.current);
    },
    [],
  );

  const onCode = (code: string) => {
    if (!serial) {
      void scanFeedback('accepted');
      // Wraca do istniejącego ekranu „Dodaj” albo go otwiera (gdy skaner wywołano z półki).
      router.dismissTo({ pathname: '/add', params: { barcode: code, scanId: String(Date.now()) } });
      return;
    }
    const item = batchStore.add(code);
    if (item) void searchItem(batchStore, item, deps);
    void scanFeedback(item ? 'accepted' : 'duplicate');
    setNotice(item ? `Dodano do listy: ${code}` : 'Ten kod jest już na liście');
    if (pauseTimer.current) clearTimeout(pauseTimer.current);
    pauseTimer.current = setTimeout(() => {
      setNotice(null);
      gate.reset();
    }, SERIAL_PAUSE_MS);
  };
  const toggleSerial = () => {
    setSerial((on) => !on);
    // Odczyt zablokowany w trakcie przerwy zostaje odblokowany od razu.
    if (pauseTimer.current) clearTimeout(pauseTimer.current);
    setNotice(null);
    gate.reset();
  };
  const recent = items.slice(-RECENT_COUNT).reverse();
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
          if (code) onCode(code);
        }}
      />
      <View style={styles.overlay} pointerEvents="box-none">
        {warning ? (
          <View style={styles.warning} accessibilityLiveRegion="polite">
            <Ionicons name="cloud-offline-outline" size={20} color="#ffd54f" />
            <Text style={styles.warningText}>{warning}</Text>
          </View>
        ) : null}
        <View style={styles.frame} />
        <Text style={styles.hint}>Nakieruj aparat na kod kreskowy płyty</Text>
        <Text style={styles.subHint}>
          {notice ?? (serial ? 'Tryb seryjny: skanuj płyty po kolei.' : 'Nieostro? Odsuń płytę i przybliż.')}
        </Text>
        <View style={[styles.bottom, { bottom: 24 + insets.bottom }]} pointerEvents="box-none">
          {serial || items.length > 0 ? (
            <View style={styles.panel}>
              {recent.length === 0 ? (
                <Text style={styles.panelText}>Lista jest pusta – zeskanuj pierwszą płytę.</Text>
              ) : (
                recent.map((item) => (
                  <View key={item.id} style={styles.panelRow}>
                    <Text style={styles.panelText} numberOfLines={1}>
                      {item.candidate?.title ?? item.title ?? item.barcode}
                    </Text>
                    <Text style={styles.panelStatus}>{statusLabel(item)}</Text>
                  </View>
                ))
              )}
              <Button
                label={`Gotowe (${items.length})`}
                icon="checkmark"
                disabled={items.length === 0}
                onPress={() => router.push('/add/batch')}
              />
            </View>
          ) : null}
          <View style={styles.actions}>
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
            <OverlayButton caption="Seryjnie" label="Skanowanie seryjne" checked={serial} onPress={toggleSerial}>
              <Ionicons name={serial ? 'albums' : 'albums-outline'} size={24} color={serial ? '#000' : '#fff'} />
            </OverlayButton>
            <OverlayButton caption="Wpisz kod" label="Wpisz kod ręcznie" onPress={typeCode}>
              <Ionicons name="keypad-outline" size={24} color="#fff" />
            </OverlayButton>
          </View>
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
  warning: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  warningText: { flex: 1, color: '#fff', fontSize: 14 },
  bottom: { position: 'absolute', left: 12, right: 12, gap: 16 },
  actions: { flexDirection: 'row', justifyContent: 'space-evenly' },
  panel: { backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 12, padding: 12, gap: 6 },
  panelRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  panelText: { color: '#fff', fontSize: 14, flexShrink: 1 },
  panelStatus: { color: '#ffd54f', fontSize: 14 },
  // Stała szerokość: zmiana stanu nie przesuwa przycisków (4 × 80 mieści się na ekranie 360 dp).
  overlayItem: { width: 80, alignItems: 'center', gap: 6 },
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
