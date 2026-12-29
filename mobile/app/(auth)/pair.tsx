import { useState } from 'react';
import { View, TouchableOpacity, KeyboardAvoidingView, StyleSheet, Platform } from 'react-native';
import { Text, TextInput } from '@/components/Texto';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import FlorDecorativa from '@/components/FlorDecorativa';
import BotaoRomantico from '@/components/BotaoRomantico';
import { alerta } from '@/lib/alerta';
import { colors } from '@/constants/colors';

export default function PairScreen() {
  const router = useRouter();
  const { user, setCouple } = useAuthStore();
  const [modo, setModo] = useState<'criar' | 'digitar'>('criar');
  const [codigo, setCodigo] = useState('');
  const [carregando, setCarregando] = useState(false);

  const copiarCodigo = async (code: string) => {
    try {
      await Clipboard.setStringAsync(code);
      alerta.sucesso('Código copiado', 'Agora é só enviar para seu amor.');
    } catch {
      alerta.erro(
        'Não foi possível copiar',
        `Anote ou selecione este código para compartilhar:\n\n${code}`
      );
    }
  };

  const gerarCodigo = async () => {
    setCarregando(true);
    try {
      const resp = await api.post('/couple/code');
      const { code } = resp.data;
      alerta.confirmar({
        titulo: 'Código do casal',
        mensagem: `Compartilhe este código com seu amor:\n\n${code}`,
        icone: 'heart',
        textoConfirmar: 'Copiar',
        textoCancelar: 'OK',
        onConfirmar: () => void copiarCodigo(code),
      });
    } catch (error: any) {
      alerta.erro('Erro', error.response?.data?.error || 'Não foi possível gerar código');
    } finally {
      setCarregando(false);
    }
  };

  const parear = async () => {
    if (!codigo) {
      alerta.aviso('Código obrigatório', 'Digite o código do convite.');
      return;
    }
    setCarregando(true);
    try {
      await api.post('/couple/pair', { code: codigo });
      const coupleResponse = await api.get('/couple');
      setCouple(coupleResponse.data.couple);
      router.replace('/(app)');
    } catch (error: any) {
      alerta.erro('Erro', error.response?.data?.error || 'Código inválido');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
      <View style={styles.cabecalho}>
        <FlorDecorativa cor={colors.amareloPastel} tamanho={28} />
        <Text style={styles.titulo}>Formem seu casal</Text>
        <Text style={styles.subtitulo}>Romeu &amp; Julieta</Text>
      </View>

      <View style={styles.modos}>
        <TouchableOpacity
          style={[styles.botaoModo, modo === 'criar' && styles.botaoModoAtivo]}
          onPress={() => setModo('criar')}
        >
          <Text style={[styles.textoModo, modo === 'criar' && styles.textoModoAtivo]}>
            Criar código
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.botaoModo, modo === 'digitar' && styles.botaoModoAtivo]}
          onPress={() => setModo('digitar')}
        >
          <Text style={[styles.textoModo, modo === 'digitar' && styles.textoModoAtivo]}>
            Digitar código
          </Text>
        </TouchableOpacity>
      </View>

      {modo === 'criar' && (
        <View style={styles.conteudoCriar}>
          <Text style={styles.instrucao}>
            Gere um código de convite e envie para seu amor. Vocês formarão um casal quando ele(a) aceitar.
          </Text>
          <BotaoRomantico
            titulo="Gerar nosso código"
            onPress={gerarCodigo}
            desabilitado={carregando}
          />
          {user && (
            <Text style={styles.usuarioLogado}>
              Conectado como: {user.name} ({user.email})
            </Text>
          )}
        </View>
      )}

      {modo === 'digitar' && (
        <View style={styles.conteudoDigitar}>
          <TextInput
            style={styles.input}
            placeholder="Código do convite"
            value={codigo}
            onChangeText={setCodigo}
            autoCapitalize="characters"
          />
          <BotaoRomantico
            titulo="Aceitar convite"
            onPress={parear}
            desabilitado={carregando || !codigo}
          />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.creme,
    paddingHorizontal: 24,
    paddingTop: 60,
  },
  cabecalho: {
    alignItems: 'center',
    marginBottom: 32,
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
  modos: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  botaoModo: {
    flex: 1,
    backgroundColor: colors.cinzaClaro,
    borderRadius: 20,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.cinzaMedio,
  },
  botaoModoAtivo: {
    backgroundColor: colors.rosaProfundo,
    borderColor: colors.rosaProfundo,
  },
  textoModo: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.cinzaEscuro,
  },
  textoModoAtivo: {
    color: colors.branco,
  },
  conteudoCriar: {
    gap: 16,
  },
  conteudoDigitar: {
    gap: 16,
  },
  instrucao: {
    fontSize: 15,
    color: colors.cinzaEscuro,
    lineHeight: 22,
    textAlign: 'center',
  },
  input: {
    backgroundColor: colors.branco,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.preto,
    borderWidth: 1.5,
    borderColor: colors.cinzaClaro,
    textAlign: 'center',
    textTransform: 'uppercase',
    elevation: 2,
    shadowColor: colors.cinzaMedio,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  usuarioLogado: {
    marginTop: 12,
    fontSize: 13,
    color: colors.cinzaEscuro,
    textAlign: 'center',
  },
});