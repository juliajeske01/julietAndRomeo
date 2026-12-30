import { useState } from 'react';
import { View, TouchableOpacity, KeyboardAvoidingView, ScrollView, StyleSheet, Platform } from 'react-native';
import { Text, TextInput } from '@/components/Texto';
import { Link, useRouter } from 'expo-router';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import FlorDecorativa from '@/components/FlorDecorativa';
import GoogleAuthButton from '@/components/GoogleAuthButton';
import { estiloFonte } from '@/constants/fonts';
import { alerta } from '@/lib/alerta';
import { colors } from '@/constants/colors';

export default function LoginScreen() {
  const router = useRouter();
  const { setSession, setCouple } = useAuthStore();
  const [carregando, setCarregando] = useState(false);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');

  const entrar = async () => {
    const emailNormalizado = email.trim();
    if (!emailNormalizado || !senha) {
      alerta.aviso('Campos obrigatórios', 'Preencha e-mail e senha.');
      return;
    }
    setCarregando(true);
    try {
      const resp = await api.post('/auth/login', { email: emailNormalizado, password: senha });
      const { token, user, couple } = resp.data;
      setSession(token, user);
      if (couple) setCouple(couple);
      router.replace(couple ? '/(app)' : '/(auth)/pair');
    } catch (error: any) {
      alerta.erro('Erro', error.response?.data?.error || 'Não foi possível entrar');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.conteudo}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.cabecalho}>
          <FlorDecorativa cor={colors.amareloPastel} tamanho={28} />
          <Text style={styles.titulo}>Entrar</Text>
          <Text style={styles.subtitulo}>Romeu &amp; Julieta</Text>
        </View>

        <View style={styles.form}>
          <View style={styles.campo}>
            <Text style={styles.rotulo}>E-mail</Text>
            <TextInput
              style={styles.input}
              placeholder="Digite seu e-mail"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              accessibilityLabel="E-mail"
            />
          </View>
          <View style={styles.campo}>
            <Text style={styles.rotulo}>Senha</Text>
            <TextInput
              style={styles.input}
              placeholder="Digite sua senha"
              value={senha}
              onChangeText={setSenha}
              secureTextEntry
              autoComplete="password"
              accessibilityLabel="Senha"
            />
          </View>
        </View>

        <TouchableOpacity style={styles.botao} onPress={entrar} disabled={carregando}>
          <Text style={styles.textoBotao}>
            {carregando ? 'Entrando...' : 'Entrar'}
          </Text>
        </TouchableOpacity>

        <View style={styles.divisor}>
          <View style={styles.linhaDivisoria} />
          <Text style={styles.textoDivisoria}>ou</Text>
          <View style={styles.linhaDivisoria} />
        </View>
        <GoogleAuthButton disabled={carregando} onBusyChange={setCarregando} />

        <View style={styles.linkCadastro}>
          <Text style={styles.textoLink}>Ainda não tem uma conta? </Text>
          <Link href="/(auth)/signup" style={[styles.linkTexto, estiloFonte(styles.linkTexto)]}>Criar conta</Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.creme,
  },
  conteudo: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 32,
  },
  cabecalho: {
    alignItems: 'center',
    marginBottom: 24,
  },
  campo: {
    gap: 6,
  },
  rotulo: {
    marginLeft: 4,
    color: colors.cinzaEscuro,
    fontSize: 14,
    fontWeight: '700',
  },
  titulo: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.rosaProfundo,
    marginTop: 8,
  },
  subtitulo: {
    fontSize: 16,
    color: colors.cinzaEscuro,
    fontWeight: '600',
  },
  form: {
    gap: 12,
    marginBottom: 20,
  },
  input: {
    backgroundColor: colors.branco,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: colors.preto,
    borderWidth: 1.5,
    borderColor: colors.cinzaClaro,
    elevation: 2,
    shadowColor: colors.cinzaMedio,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  botao: {
    backgroundColor: colors.rosaProfundo,
    borderRadius: 28,
    paddingVertical: 16,
    alignItems: 'center',
    elevation: 4,
    shadowColor: colors.rosaProfundo,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  textoBotao: {
    color: colors.branco,
    fontSize: 17,
    fontWeight: '700',
  },
  divisor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 18,
  },
  linhaDivisoria: {
    flex: 1,
    height: 1,
    backgroundColor: colors.cinzaClaro,
  },
  textoDivisoria: {
    color: colors.cinzaMedio,
    fontSize: 13,
  },
  linkCadastro: {
    marginTop: 20,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  textoLink: {
    fontSize: 14,
    color: colors.cinzaEscuro,
  },
  linkTexto: {
    fontSize: 14,
    color: colors.rosaProfundo,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});