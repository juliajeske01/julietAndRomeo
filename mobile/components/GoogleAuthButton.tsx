import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '@/components/Texto';
import { makeRedirectUri } from 'expo-auth-session';
import { useIdTokenAuthRequest } from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import { isAxiosError } from 'axios';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import type { Couple, User } from '@/lib/store';
import { alerta } from '@/lib/alerta';
import { colors } from '@/constants/colors';

WebBrowser.maybeCompleteAuthSession();

interface GoogleAuthButtonProps {
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
}

interface AuthResponse {
  token: string;
  user: User;
  couple: Couple | null;
}

interface GoogleAuthFlowProps extends GoogleAuthButtonProps {
  webClientId: string;
  androidClientId: string;
  iosClientId?: string;
}

function GoogleAuthFlow({
  disabled,
  onBusyChange,
  webClientId,
  androidClientId,
  iosClientId,
}: GoogleAuthFlowProps) {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const setCouple = useAuthStore((state) => state.setCouple);
  const [busy, setBusy] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handledResponse = useRef<object | null>(null);
  const [request, response, promptAsync] = useIdTokenAuthRequest({
    webClientId,
    androidClientId,
    iosClientId,
    selectAccount: true,
    redirectUri: makeRedirectUri({
      scheme: 'romeujulieta',
      path: 'oauthredirect',
    }),
  });

  const updateBusy = useCallback((nextBusy: boolean) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    setBusy(nextBusy);
    onBusyChange?.(nextBusy);

    if (nextBusy) {
      timeoutRef.current = setTimeout(() => {
        timeoutRef.current = null;
        setBusy(false);
        onBusyChange?.(false);
        alerta.erro('Tempo esgotado', 'Não foi possível concluir o login com Google. Tente novamente.');
      }, 45000);
    }
  }, [onBusyChange]);

  useEffect(() => () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  }, []);

  const finishLogin = useCallback(async (idToken: string) => {
    const result = await api.post<AuthResponse>('/auth/google', { idToken });
    const { token, user, couple } = result.data;
    setSession(token, user);

    if (couple) {
      setCouple(couple);
    }

    router.replace(couple ? '/(app)' : '/(auth)/pair');
  }, [router, setCouple, setSession]);

  useEffect(() => {
    if (!response || handledResponse.current === response) return;

    if (response.type === 'success') {
      const idToken = response.params.id_token || response.authentication?.idToken;
      if (!idToken) {
        handledResponse.current = response;
        updateBusy(false);
        alerta.erro('Erro no login Google', 'O Google não retornou um token de identificação. Tente novamente.');
        return;
      }

      handledResponse.current = response;
      void finishLogin(idToken)
        .catch((error: unknown) => {
          const message = isAxiosError<{ error?: string }>(error)
            ? error.response?.data?.error
            : undefined;
          alerta.erro('Erro no login Google', message || 'Não foi possível autenticar com Google.');
        })
        .finally(() => updateBusy(false));
      return;
    }

    if (response.type === 'error') {
      handledResponse.current = response;
      updateBusy(false);
      alerta.erro(
        'Erro no login Google',
        response.error?.message || response.params.error_description || 'Não foi possível autenticar com Google.',
      );
      return;
    }

    if (response.type === 'cancel' || response.type === 'dismiss') {
      handledResponse.current = response;
      updateBusy(false);
    }
  }, [finishLogin, response, updateBusy]);

  const entrarComGoogle = async () => {
    if (!request) {
      alerta.aviso('Aguarde', 'A autenticação Google ainda está sendo preparada.');
      return;
    }

    updateBusy(true);
    try {
      const result = await promptAsync();
      if (result.type === 'cancel' || result.type === 'dismiss') {
        updateBusy(false);
      } else if (result.type === 'error') {
        handledResponse.current = result;
        updateBusy(false);
        alerta.erro(
          'Erro no login Google',
          result.error?.message || result.params.error_description || 'Não foi possível autenticar com Google.',
        );
      }
    } catch {
      updateBusy(false);
      alerta.erro('Erro no login Google', 'Não foi possível abrir a autenticação Google.');
    }
  };

  return (
    <TouchableOpacity
      style={[styles.botao, (disabled || busy) && styles.botaoDesabilitado]}
      onPress={entrarComGoogle}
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

export default function GoogleAuthButton(props: GoogleAuthButtonProps) {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const platformClientId = Platform.OS === 'android'
    ? androidClientId
    : Platform.OS === 'ios'
      ? iosClientId
      : webClientId;

  if (!platformClientId) {
    const clientIdType = Platform.OS === 'android'
      ? 'EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID'
      : Platform.OS === 'ios'
        ? 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID'
        : 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID';

    return (
      <View>
        <TouchableOpacity
          style={[styles.botao, props.disabled && styles.botaoDesabilitado]}
          onPress={() => alerta.aviso('Google não configurado', `Adicione ${clientIdType} ao arquivo mobile/.env.`)}
          disabled={props.disabled}
          accessibilityRole="button"
          accessibilityLabel="Continuar com Google"
        >
          <View style={styles.googleMarca}>
            <Text style={styles.googleLetra}>G</Text>
          </View>
          <Text style={styles.textoBotao}>Continuar com Google</Text>
        </TouchableOpacity>
        <Text style={styles.avisoConfig}>
          Configure os client IDs Google em mobile/.env para ativar esta opção.
        </Text>
      </View>
    );
  }

  return (
    <GoogleAuthFlow
      {...props}
      webClientId={webClientId || ''}
      androidClientId={androidClientId || ''}
      iosClientId={iosClientId}
    />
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
  avisoConfig: {
    marginTop: 6,
    textAlign: 'center',
    color: colors.cinzaMedio,
    fontSize: 11,
  },
});
