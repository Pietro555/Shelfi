import { useMemo } from 'react';

import { useTheme } from './ThemeProvider';
import type { Theme } from './themes';

/**
 * Style zależne od motywu, przeliczane tylko przy zmianie motywu.
 * Wzorzec: `const makeStyles = (t: Theme) => StyleSheet.create({...})` poza komponentem,
 * w komponencie `const styles = useThemedStyles(makeStyles)`.
 */
export function useThemedStyles<T>(factory: (theme: Theme) => T): T {
  const theme = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
}
