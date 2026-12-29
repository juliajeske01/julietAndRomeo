import type { ComponentProps } from 'react';
import { Text as TextNativo, TextInput as TextInputNativo } from 'react-native';
import { estiloFonte } from '@/constants/fonts';

// Substituem Text e TextInput do react-native para aplicar a fonte do app.

export function Text({ style, ...props }: ComponentProps<typeof TextNativo>) {
  return <TextNativo {...props} style={[style, estiloFonte(style)]} />;
}

export function TextInput({ style, ...props }: ComponentProps<typeof TextInputNativo>) {
  return <TextInputNativo {...props} style={[style, estiloFonte(style)]} />;
}
