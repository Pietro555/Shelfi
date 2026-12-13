import { Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

/** Tekst w kolorze motywu (React Native domyślnie rysuje czarny, nieczytelny w ciemnym motywie). */
export function Text({ style, ...props }: TextProps) {
  const { colors } = useTheme();
  return <RNText {...props} style={[{ color: colors.text }, style]} />;
}

/** Pole tekstowe w stylu motywu: tło, ramka, tekst i podpowiedź. */
export function TextInput({ style, ...props }: TextInputProps) {
  const { colors, radius } = useTheme();
  return (
    <RNTextInput
      placeholderTextColor={colors.textMuted}
      selectionColor={colors.accent}
      {...props}
      style={[
        {
          color: colors.text,
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.m,
          paddingLeft: 12,
          paddingRight: 12,
          paddingVertical: 10,
          fontSize: 16,
        },
        style,
      ]}
    />
  );
}
