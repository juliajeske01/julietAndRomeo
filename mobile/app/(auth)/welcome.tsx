import { ScrollView, View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '@/components/Texto';
import { useRouter } from 'expo-router';
import FlorDecorativa from '@/components/FlorDecorativa';
import { colors } from '@/constants/colors';

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.cabecalho}>
        <FlorDecorativa cor={colors.amareloPastel} tamanho={32} />
        <Text style={styles.tituloApp}>Romeu &amp; Julieta</Text>
        <FlorDecorativa cor={colors.amareloPastel} tamanho={32} />
      </View>

      <View style={styles.conteudo}>
        <Text style={styles.subtitulo}>
          Um cantinho só de vocês dois
        </Text>
        <Text style={styles.descricao}>
          Crieem sua conta, pareiem com seu amor e descubram juntos o que assistir,
          ler e ouvir em seguida.
        </Text>
      </View>

      <View style={styles.botoes}>
        <TouchableOpacity
          style={styles.botaoCadastrar}
          onPress={() => router.push('/(auth)/signup')}
        >
          <Text style={styles.textoBotao}>Criar nossa conta</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.botaoEntrar}
          onPress={() => router.push('/(auth)/login')}
        >
          <Text style={styles.textoBotaoEntrar}>Já temos uma conta</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.rodape}>
        <Text style={styles.textoRodape}>feito com 💖 para casais</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.rosaSuave,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    backgroundColor: colors.rosaSuave,
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 32,
  },
  cabecalho: {
    alignItems: 'center',
    marginBottom: 28,
  },
  tituloApp: {
    fontSize: 42,
    fontWeight: '800',
    color: colors.rosaProfundo,
    marginVertical: 12,
    textAlign: 'center',
    letterSpacing: 1,
  },
  conteudo: {
    gap: 12,
  },
  subtitulo: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.preto,
    textAlign: 'center',
  },
  descricao: {
    fontSize: 15,
    color: colors.cinzaEscuro,
    textAlign: 'center',
    lineHeight: 22,
    marginHorizontal: 20,
  },
  botoes: {
    gap: 12,
    marginTop: 30,
  },
  botaoCadastrar: {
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
  botaoEntrar: {
    backgroundColor: colors.branco,
    borderRadius: 28,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.rosaProfundo,
    elevation: 2,
    shadowColor: colors.rosaProfundo,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  textoBotao: {
    color: colors.branco,
    fontSize: 16,
    fontWeight: '700',
  },
  textoBotaoEntrar: {
    color: colors.rosaProfundo,
    fontSize: 16,
    fontWeight: '700',
  },
  rodape: {
    marginTop: 28,
    alignItems: 'center',
  },
  textoRodape: {
    fontSize: 12,
    color: colors.cinzaMedio,
    fontWeight: '600',
  },
});