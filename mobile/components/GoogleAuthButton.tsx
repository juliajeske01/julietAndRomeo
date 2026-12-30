import { useState } from 'react';
import { Platform, StyleSheet, TouchableOpacity, TurboModuleRegistry, View } from 'react-native';
import { Text } from '@/components/Texto';
import { useRouter } from 'expo-router';
import { isAxiosError } from 'axios';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import type { Couple, User } from '@/lib/store';
import { alerta } from '@/lib/alerta';
import { colors } from '@/constants/colors';

interface GoogleAuthButtonProps {
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
}

interface AuthResponse {
  token: string;
  user: User;
  couple: Couple | null;
}

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
const ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? '';

// O login nativo pede o client ID do tipo Web; o do Android é reconhecido pelo pacote e SHA-1.
const configurado =
  Platform.OS === 'android' && !!WEB_CLIENT_ID && WEB_CLIENT_ID !== ANDROID_CLIENT_ID;

class ModuloAusenteError extends Error {}

/** Abre o seletor de contas do Google. Retorna null se a pessoa cancelar. */
async function obterIdToken(): Promise<string | null> {
  // Só carrega a biblioteca se o app instalado tiver o módulo nativo: sem ele, o próprio import
  // gera um erro fatal que o try/catch não segura.
  if (!TurboModuleRegistry.get('RNGoogleSignin')) throw new ModuloAusenteError();
  const { GoogleSignin } =
    require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');

  GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  // Sem isto o Google reutiliza a última conta em vez de deixar escolher.
  await GoogleSignin.signOut();

  const resposta = await GoogleSignin.signIn();
  if (resposta.type === 'cancelled') return null;
  if (!resposta.data.idToken) throw new Error('Google não retornou o token de identificação');
  return resposta.data.idToken;
}

function mensagemDeErro(error: unknown): string {
  if (isAxiosError<{ error?: string }>(error)) {
    return error.response?.data?.error ?? 'Não foi possível conectar à API. Tente novamente.';
  }
  const { code, message = '' } = (error ?? {}) as { code?: string | number; message?: string };
  if (String(code) === '10' || message.includes('DEVELOPER_ERROR')) {
    return 'O Google não reconheceu este app. Confira o pacote, o SHA-1 e o client ID Web no Google Cloud.';
  }
  if (code === 'PLAY_SERVICES_NOT_AVAILABLE') {
    return 'Atualize o Google Play Services para entrar com o Google.';
  }
  if (error instanceof ModuloAusenteError) {
    return 'Esta versão instalada do app ainda não tem o login Google. Gere e instale o app novamente.';
  }
  return 'Não foi possível autenticar com Google. Tente novamente.';
}

export default function GoogleAuthButton({ disabled, onBusyChange }: GoogleAuthButtonProps) {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const setCouple = useAuthStore((state) => state.setCouple);
  const [busy, setBusy] = useState(false);

  const updateBusy = (nextBusy: boolean) => {
    setBusy(nextBusy);
    onBusyChange?.(nextBusy);
  };

  const entrarComGoogle = async () => {
    if (!configurado) {
      alerta.aviso(
        'Google não configurado',
        Platform.OS === 'android'
          ? 'Defina em mobile/.env o EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID com um client ID do tipo Web, diferente do Android.'
          : 'O login com Google está disponível só no Android por enquanto.'
      );
      return;
    }

    updateBusy(true);
    try {
      const idToken = await obterIdToken();
      if (!idToken) return;

      const { data } = await api.post<AuthResponse>('/auth/google', { idToken });
      setSession(data.token, data.user);
      if (data.couple) setCouple(data.couple);
      router.replace(data.couple ? '/(app)' : '/(auth)/pair');
    } catch (error) {
      console.warn('Login Google:', error);
      alerta.erro('Erro no login Google', mensagemDeErro(error));
    } finally {
      updateBusy(false);
    }
  };

  return (
    <TouchableOpacity
      style={[styles.botao, (disabled || busy) && styles.botaoDesabilitado]}
      onPress={() => void entrarComGoogle()}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel="Continuar com Google"
    >
      <View style={styles.googleMarca}>
        <Text style={styles.googleLetra}>G</Text>
      </View>
      <Text style={styles.textoBotao}>
        {busy ? 'Conectando com Google...' : 'Continuar com Google'}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  botao: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 18,
    backgroundColor: colors.branco,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: colors.rosaSuave,
  },
  botaoDesabilitado: {
    opacity: 0.6,
  },
  googleMarca: {
    width: 25,
    height: 25,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.creme,
  },
  googleLetra: {
    color: '#4285F4',
    fontSize: 17,
    fontWeight: '800',
  },
  textoBotao: {
    color: colors.cinzaEscuro,
    fontSize: 15,
    fontWeight: '700',
  },
});
