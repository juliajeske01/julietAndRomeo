import { isLoaded } from 'expo-font';
import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import { JosefinSans_400Regular } from '@expo-google-fonts/josefin-sans/400Regular';
import { JosefinSans_400Regular_Italic } from '@expo-google-fonts/josefin-sans/400Regular_Italic';
import { JosefinSans_600SemiBold } from '@expo-google-fonts/josefin-sans/600SemiBold';
import { JosefinSans_700Bold } from '@expo-google-fonts/josefin-sans/700Bold';
import { Roboto_400Regular } from '@expo-google-fonts/roboto/400Regular';
import { Roboto_400Regular_Italic } from '@expo-google-fonts/roboto/400Regular_Italic';
import { Roboto_600SemiBold } from '@expo-google-fonts/roboto/600SemiBold';
import { Roboto_700Bold } from '@expo-google-fonts/roboto/700Bold';

// Fonte principal do app.
export const fontesPrincipais = {
  JosefinSans_400Regular,
  JosefinSans_400Regular_Italic,
  JosefinSans_600SemiBold,
  JosefinSans_700Bold,
};

// Usadas somente quando a Josefin Sans não carrega.
export const fontesReserva = {
  Roboto_400Regular,
  Roboto_400Regular_Italic,
  Roboto_600SemiBold,
  Roboto_700Bold,
};

/**
 * Converte fontWeight/fontStyle no arquivo de fonte correspondente.
 * O peso volta para "normal" porque já está no arquivo; mantê-lo geraria negrito artificial.
 * Chame durante a renderização, nunca em StyleSheet.create: depende das fontes já carregadas.
 */
export function estiloFonte(style?: StyleProp<TextStyle>): TextStyle {
  const { fontWeight, fontStyle } = StyleSheet.flatten(style) ?? {};
  const peso = fontWeight === 'bold' ? 700 : Number(fontWeight) || 400;

  // A Josefin Sans vai só até 700: 800 e 900 usam o Bold.
  const variante =
    peso >= 700
      ? '700Bold'
      : peso >= 600
        ? '600SemiBold'
        : fontStyle === 'italic'
          ? '400Regular_Italic'
          : '400Regular';

  const fontFamily = [`JosefinSans_${variante}`, `Roboto_${variante}`].find((nome) => isLoaded(nome));
  if (!fontFamily) return {};

  return { fontFamily, fontWeight: 'normal', fontStyle: 'normal' };
}
