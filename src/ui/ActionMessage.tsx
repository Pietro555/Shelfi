import { StyleSheet } from 'react-native';

import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';

import { Text } from './Text';

/** Wynik akcji (np. „Usunięto…”, „Uzupełnione…”) pokazywany tuż pod przyciskiem, który ją uruchomił. */
export function ActionMessage({ text }: { text: string | null | undefined }) {
  const styles = useThemedStyles(makeStyles);
  if (!text) return null;
  return (
    <Text style={styles.message} accessibilityLiveRegion="polite">
      {text}
    </Text>
  );
}

/** Komunikat przypisany do akcji: `{ action, text }`; `textFor(m, 'x')` daje tekst tylko dla akcji „x”. */
export interface ActionResult<A extends string> {
  action: A;
  text: string;
}

export function textFor<A extends string>(result: ActionResult<A> | null, action: A): string | null {
  return result?.action === action ? result.text : null;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    message: {
      padding: 12,
      borderRadius: t.radius.m,
      backgroundColor: t.colors.surfaceAlt,
      textAlign: 'center',
      overflow: 'hidden',
    },
  });
