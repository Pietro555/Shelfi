import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  type GestureResponderEvent,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { doubleTap, fitInside, moveFingers, NO_ZOOM, type Point, type Size, type Zoom } from '../zoom';

/** Najdłuższe stuknięcie i przerwa między stuknięciami. */
const TAP_MS = 300;
/** Ruch palca, który jeszcze jest stuknięciem. */
const TAP_SLOP = 10;
/** Odległość między stuknięciami, które liczą się jako podwójne. */
const DOUBLE_TAP_SLOP = 40;
const ZOOM_MS = 200;

interface Props {
  title: string;
  coverPath: string;
  onClose: () => void;
}

/** Okładka na pełnym ekranie: szczypanie i dwukrotne stuknięcie powiększają, krzyżyk i „wstecz” zamykają. */
export function CoverViewer({ title, coverPath, onClose }: Props) {
  const { top, right } = useSafeAreaInsets();
  const reduceMotion = useRef(false);
  const [animation, setAnimation] = useState<'fade' | 'none' | null>(null);

  // Otwarcie czeka na odpowiedź systemu (chwila), bo rodzaju animacji nie da się zmienić w trakcie.
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled) return;
        reduceMotion.current = reduce;
        setAnimation(reduce ? 'none' : 'fade');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!animation) return null;
  return (
    <Modal
      visible
      animationType={animation}
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
      backdropColor="#000"
    >
      <StatusBar style="light" />
      <ZoomableImage title={title} uri={coverPath} reduceMotion={reduceMotion} />
      <Pressable
        style={[styles.close, { top: top + 8, right: right + 8 }]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Zamknij okładkę"
      >
        <Ionicons name="close" size={26} color="#fff" />
      </Pressable>
    </Modal>
  );
}

function fingers(e: GestureResponderEvent): Point[] {
  return e.nativeEvent.touches.map((t) => ({ x: t.pageX, y: t.pageY }));
}

function ZoomableImage({
  title,
  uri,
  reduceMotion,
}: {
  title: string;
  uri: string;
  reduceMotion: React.RefObject<boolean>;
}) {
  const window = useWindowDimensions();
  const [view, setView] = useState<Size>(window);
  // Do wczytania obrazu przyjmujemy kwadrat, jak typowa okładka.
  const [image, setImage] = useState<Size>({ width: 1, height: 1 });
  const fitted = fitInside(image, view);

  const [x] = useState(() => new Animated.Value(0));
  const [y] = useState(() => new Animated.Value(0));
  const [scale] = useState(() => new Animated.Value(1));
  // Stan gestu poza Reactem: ruch palca nie renderuje ekranu.
  const zoom = useRef<Zoom>(NO_ZOOM);
  const last = useRef<Point[]>([]);
  const start = useRef<{ at: Point; time: number } | null>(null);
  const lastTap = useRef<{ at: Point; time: number } | null>(null);

  const show = (next: Zoom, animated = false) => {
    zoom.current = next;
    if (animated && !reduceMotion.current) {
      const to = (value: Animated.Value, toValue: number) =>
        Animated.timing(value, {
          toValue,
          duration: ZOOM_MS,
          easing: Easing.bezier(0.23, 1, 0.32, 1),
          useNativeDriver: true,
        });
      Animated.parallel([to(x, next.x), to(y, next.y), to(scale, next.scale)]).start();
      return;
    }
    // `setValue` przerywa trwającą animację.
    x.setValue(next.x);
    y.setValue(next.y);
    scale.setValue(next.scale);
  };

  const onGrant = (e: GestureResponderEvent) => {
    last.current = fingers(e);
    const at = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
    start.current = last.current.length > 1 ? null : { at, time: Date.now() };
  };

  const onMove = (e: GestureResponderEvent) => {
    const now = fingers(e);
    const from = start.current?.at;
    // Drobne drgnięcie palca przy stuknięciu nie przesuwa obrazu.
    if (from && now.length === 1 && Math.hypot(now[0].x - from.x, now[0].y - from.y) < TAP_SLOP) return;
    start.current = null;
    const next = moveFingers(zoom.current, last.current, now, fitted, view);
    last.current = now;
    if (next !== zoom.current) show(next);
  };

  const onRelease = () => {
    const tap = start.current;
    start.current = null;
    last.current = [];
    const time = Date.now();
    if (!tap || time - tap.time > TAP_MS) {
      lastTap.current = null;
      return;
    }
    const previous = lastTap.current;
    if (
      previous &&
      tap.time - previous.time < TAP_MS &&
      Math.hypot(tap.at.x - previous.at.x, tap.at.y - previous.at.y) < DOUBLE_TAP_SLOP
    ) {
      lastTap.current = null;
      show(doubleTap(zoom.current, tap.at, fitted, view), true);
      return;
    }
    lastTap.current = { at: tap.at, time };
  };

  return (
    <View
      testID="cover-viewer"
      style={styles.screen}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width === view.width && height === view.height) return;
        setView({ width, height });
        show(NO_ZOOM);
      }}
      onStartShouldSetResponder={() => true}
      onResponderGrant={onGrant}
      onResponderMove={onMove}
      onResponderRelease={onRelease}
      onResponderTerminate={() => {
        start.current = null;
        last.current = [];
      }}
    >
      <Animated.View
        testID="cover-viewer-zoom"
        style={[styles.image, { transform: [{ translateX: x }, { translateY: y }, { scale }] }]}
      >
        <Image
          source={{ uri }}
          resizeMode="contain"
          style={styles.image}
          accessible
          accessibilityLabel={`Okładka na pełnym ekranie: ${title}`}
          onLoad={(e) => {
            // Na web zdarzenie nie podaje wymiarów – zostaje kwadrat.
            const source = e.nativeEvent.source;
            if (source?.width && source.height) setImage({ width: source.width, height: source.height });
          }}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000', overflow: 'hidden' },
  image: { width: '100%', height: '100%', pointerEvents: 'none' },
  close: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
});
