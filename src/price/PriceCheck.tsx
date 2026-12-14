import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { Text } from '@/ui/Text';

import { priceLinks, type PriceShopId } from './priceLinks';
import { ShopLogo } from './ShopLogo';

// Barwy sklepów: Empik czarno-biały z napisem „empik”, Winylownia pomarańczowa (theme-color strony), Discogs grafitowy.
const BRANDS: Record<PriceShopId, { bg: string; fg: string }> = {
  empik: { bg: '#000000', fg: '#FFFFFF' },
  winylownia: { bg: '#ED7112', fg: '#FFFFFF' },
  discogs: { bg: '#333333', fg: '#FFFFFF' },
};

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
          {links.map((l) => {
            const b = BRANDS[l.id];
            return (
              <Pressable
                key={l.id}
                onPress={() => Linking.openURL(l.url).catch(() => {})}
                accessibilityRole="link"
                accessibilityLabel={`Sprawdź cenę w ${l.label}`}
                style={({ pressed }) => [styles.shop, { backgroundColor: b.bg, opacity: pressed ? 0.85 : 1 }]}
              >
                <ShopLogo id={l.id} color={b.fg} />
                {l.id === 'empik' ? (
                  <Text style={[styles.empikWordmark, { color: b.fg }]}>empik</Text>
                ) : (
                  <Text style={[styles.shopText, { color: b.fg }]} numberOfLines={1} adjustsFontSizeToFit>
                    {l.label}
                  </Text>
                )}
              </Pressable>
            );
          })}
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
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.colors.border,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 10,
    },
    shopText: { fontWeight: '700', fontSize: 15, flexShrink: 1 },
    empikWordmark: { fontWeight: '800', fontSize: 19, letterSpacing: -0.5 },
  });
