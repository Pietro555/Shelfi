import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

import { priceLinks } from './priceLinks';

interface Props {
  album: { title: string; artistCredit: string; barcode: string | null; format: string };
}

/** Przycisk „Sprawdź cenę”: rozwija wybór sklepów, wybór otwiera wyszukiwanie w przeglądarce. */
export function PriceCheck({ album }: Props) {
  const styles = useThemedStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const links = priceLinks(album);

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.toggle, { opacity: pressed ? 0.85 : 1 }]}
      >
        <Ionicons name="pricetag-outline" size={18} style={styles.toggleText} />
        <Text style={styles.toggleText}>Sprawdź cenę</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} style={styles.toggleText} />
      </Pressable>
      {open ? (
        <View style={styles.row}>
          {links.map((l) => (
            <Pressable
              key={l.id}
              onPress={() => Linking.openURL(l.url).catch(() => {})}
              accessibilityRole="link"
              accessibilityLabel={`Sprawdź cenę w ${l.label}`}
              style={({ pressed }) => [styles.shop, { opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={styles.shopText}>{l.label}</Text>
              <Ionicons name="open-outline" size={14} style={styles.shopText} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { marginTop: 8, gap: 8 },
    toggle: {
      minHeight: 48,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingHorizontal: 16,
    },
    toggleText: { color: t.colors.text, fontWeight: '700', fontSize: 16 },
    row: { flexDirection: 'row', gap: 8 },
    shop: {
      flex: 1,
      minHeight: 44,
      borderRadius: 999,
      backgroundColor: t.colors.surfaceAlt,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 12,
    },
    shopText: { color: t.colors.accent, fontWeight: '600', fontSize: 15 },
  });
