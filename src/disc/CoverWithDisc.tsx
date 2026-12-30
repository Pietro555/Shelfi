import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { ZoomableCover } from '@/covers/components/ZoomableCover';
import type { AlbumDetails } from '@/shelf/types';
import { playSound } from '@/sound/playSound';
import type { SoundName } from '@/sound/sounds';

import { DiscArt, discLabel } from './DiscArt';

type DiscAlbum = Pick<AlbumDetails, 'title' | 'coverPath' | 'format' | 'discColor' | 'discImagePath'>;

const SLIDE_MS = 600;
const SPIN_MS = 500;
const SLIDE_DELAY_MS = 150;

/** Dźwięk wysuwania płyty z papierowej koperty (CD krócej, winyl dłużej i niżej); „Inne” bez dźwięku. */
export function slideSound(format: AlbumDetails['format']): SoundName | null {
  if (format === 'CD') return 'sleeveCd';
  if (format === 'VINYL') return 'sleeveVinyl';
  return null;
}

/** Okładka z płytą (dla formatu „Inne” bez zdjęcia nośnika – sama okładka), która przy wejściu wysuwa się w prawo z lekkim obrotem. Stuknięcie płyty ją obraca, a okładki – otwiera ją na pełnym ekranie. */
export function CoverWithDisc({
  album,
  size,
  sound = playSound,
}: {
  album: DiscAlbum;
  size: number;
  /** Dźwięk przy wysunięciu płyty (domyślnie według Ustawień). */
  sound?: (name: SoundName) => void;
}) {
  const [slide] = useState(() => new Animated.Value(0));
  const [spin] = useState(() => new Animated.Value(0));
  const discSize = Math.round(size * 0.92);

  const hasDisc = album.format !== 'OTHER' || !!album.discImagePath;
  const name = hasDisc ? slideSound(album.format) : null;
  useEffect(() => {
    if (!name) return;
    const timer = setTimeout(() => sound(name), SLIDE_DELAY_MS);
    return () => clearTimeout(timer);
    // Tylko przy wejściu na ekran płyty, nie przy każdym odświeżeniu danych.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled) return;
        if (reduce) {
          slide.setValue(1);
          return;
        }
        Animated.timing(slide, {
          toValue: 1,
          duration: SLIDE_MS,
          delay: SLIDE_DELAY_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      });
    return () => {
      cancelled = true;
    };
  }, [slide]);

  const spinOnce = () => {
    spin.setValue(0);
    Animated.timing(spin, {
      toValue: 1,
      duration: SPIN_MS,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  const translateX = slide.interpolate({ inputRange: [0, 1], outputRange: [0, size * 0.5] });
  const rotate = slide.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] });
  const spinRotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  // „Inne” (cyfrowe, kaseta…) nie ma rysunku płyty – sama okładka, chyba że jest zdjęcie nośnika.
  if (!hasDisc) {
    return <ZoomableCover title={album.title} coverPath={album.coverPath} size={size} />;
  }

  return (
    // Szerokość = okładka + wysunięta połowa płyty, więc całość jest wyśrodkowana.
    <View style={{ width: size * 1.5, height: size }}>
      <Animated.View
        style={[
          styles.disc,
          { top: (size - discSize) / 2, left: (size - discSize) / 2 },
          { transform: [{ translateX }, { rotate }, { rotate: spinRotate }] },
        ]}
      >
        <Pressable
          testID="disc"
          onPress={spinOnce}
          accessibilityRole="button"
          accessibilityLabel={discLabel(album.format, album.discColor, !!album.discImagePath)}
          accessibilityHint="Obraca płytę"
        >
          <DiscArt
            size={discSize}
            format={album.format}
            color={album.discColor}
            imagePath={album.discImagePath}
            labelImagePath={album.coverPath}
          />
        </Pressable>
      </Animated.View>
      <View style={styles.cover}>
        <ZoomableCover title={album.title} coverPath={album.coverPath} size={size} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  disc: { position: 'absolute' },
  cover: {
    position: 'absolute',
    left: 0,
    top: 0,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 2, height: 2 },
    elevation: 4,
  },
});
