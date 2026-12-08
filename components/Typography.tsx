// Text y TextInput con la fuente de la app (Inter): usar estos en lugar de los de react-native.
import { forwardRef } from 'react';
import {
  Text as NativeText,
  TextInput as NativeTextInput,
  StyleSheet,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';

// Tipografía de la app: Inter. Se cargan solo cuatro grosores para mantener un estilo liviano y minimalista.
export const fontAssets = { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold };

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

// Cada grosor de una fuente cargada es una familia distinta (en Android y en la web `fontWeight` no la cambia),
// así que se traduce el `fontWeight` pedido a su familia. Los grosores más pesados se suavizan un escalón.
const familyForWeight = (weight: TextStyle['fontWeight']): string => {
  switch (String(weight ?? '400')) {
    case '500':
      return fonts.medium;
    case '600':
    case '700':
    case 'bold':
      return fonts.semibold;
    case '800':
    case '900':
      return fonts.bold;
    default:
      return fonts.regular;
  }
};

const withFont = (style: TextProps['style']) => {
  const flat = StyleSheet.flatten(style) || {};
  if (flat.fontFamily && !flat.fontFamily.startsWith('Inter_')) return style;
  const { fontWeight, ...rest } = flat;
  return [{ fontFamily: familyForWeight(fontWeight), letterSpacing: -0.1 }, rest];
};

export const Text = forwardRef<NativeText, TextProps>(({ style, ...props }, ref) => (
  <NativeText ref={ref} {...props} style={withFont(style)} />
));
Text.displayName = 'Text';

export const TextInput = forwardRef<NativeTextInput, TextInputProps>(({ style, ...props }, ref) => (
  <NativeTextInput ref={ref} {...props} style={withFont(style)} />
));
TextInput.displayName = 'TextInput';
