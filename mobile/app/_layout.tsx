import { ActivityIndicator, Pressable, TurboModuleRegistry, View } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import AlertaHost from '@/components/AlertaHost';
import { Text } from '@/components/Texto';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Slot } from 'expo-router';
import { queryClient } from '@/lib/query';
import { fontesPrincipais, fontesReserva } from '@/constants/fonts';
import { colors, gradienteRomantico } from '@/constants/colors';

// TEMPORÁRIO: mostra no terminal do Metro se o app instalado é a build nova. Remover após confirmar.
if (__DEV__) {
  const temModulo = (nome: string) => (requireOptionalNativeModule(nome) ? 'sim' : 'NÃO');
  console.log(
    `[BUILD] fotos: ${temModulo('ExponentImagePicker')} | copiar: ${temModulo('ExpoClipboard')} | ` +
      `google: ${TurboModuleRegistry.get('RNGoogleSignin') ? 'sim' : 'NÃO'}`
  );
}

export default function RootLayout() {
  const [fontLoadAttempt, setFontLoadAttempt] = useState(0);

  return (
    <RootLayoutContent
      key={fontLoadAttempt}
      retryFonts={() => setFontLoadAttempt((attempt) => attempt + 1)}
    />
  );
}

function RootLayoutContent({ retryFonts }: { retryFonts: () => void }) {
  const [iconsLoaded, iconsError] = useFonts(Ionicons.font);
  // Falha em uma fonte de texto não bloqueia o app: estiloFonte cai para a Roboto.
  const [principalLoaded, principalError] = useFonts(fontesPrincipais);
  const [reservaLoaded, reservaError] = useFonts(fontesReserva);
  const textFontsReady =
    (principalLoaded || principalError) && (reservaLoaded || reservaError);

  if (iconsError) {
    return (
      <LinearGradient colors={gradienteRomantico} style={{ flex: 1 }}>
        <StatusBar style="dark" />
        <View style={styles.centered}>
          <Text style={styles.fontError}>
            Não foi possível carregar os ícones.
          </Text>
          <Pressable onPress={retryFonts} style={styles.retryButton}>
            <Text style={styles.retryLabel}>Tentar novamente</Text>
          </Pressable>
        </View>
      </LinearGradient>
    );
  }

  if (!iconsLoaded || !textFontsReady) {
    return (
      <LinearGradient colors={gradienteRomantico} style={{ flex: 1 }}>
        <StatusBar style="dark" />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.rosaProfundo} />
        </View>
      </LinearGradient>
    );
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <LinearGradient colors={gradienteRomantico} style={{ flex: 1 }}>
          <StatusBar style="dark" />
          <Slot />
          <AlertaHost />
        </LinearGradient>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = {
  centered: { flex: 1, justifyContent: 'center' as const, alignItems: 'center' as const, padding: 24 },
  fontError: { color: colors.cinzaEscuro, fontSize: 16, textAlign: 'center' as const },
  retryButton: {
    marginTop: 16,
    borderRadius: 24,
    backgroundColor: colors.rosaProfundo,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  retryLabel: { color: colors.branco, fontWeight: '700' as const },
};