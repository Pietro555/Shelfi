import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Dolny odstęp przewijanej treści: `base` + wysokość przycisków nawigacji systemu. Android w trybie
 * edge-to-edge rysuje aplikację pod nimi, więc bez tego ostatnie elementy listy są zasłonięte.
 */
export function useBottomPadding(base: number): { paddingBottom: number } {
  const { bottom } = useSafeAreaInsets();
  return { paddingBottom: base + bottom };
}
