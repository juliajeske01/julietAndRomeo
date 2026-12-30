import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { Text, TextInput } from '@/components/Texto';
import { api } from '@/lib/api';
import { useConexoes } from '@/lib/conexoes';
import FlorDecorativa from '@/components/FlorDecorativa';
import BotaoRomantico from '@/components/BotaoRomantico';
import { alerta } from '@/lib/alerta';
import { colors } from '@/constants/colors';

type Provedor = 'spotify' | 'letterboxd';

const NOMES: Record<Provedor, string> = { spotify: 'Spotify', letterboxd: 'Letterboxd' };

function mostrarErro(error: unknown) {
  alerta.erro(
    'Não deu certo',
    (isAxiosError<{ error?: string }>(error) && error.response?.data?.error) ||
      'Verifique sua conexão e tente novamente.'
  );
}

export default function LinksScreen() {
  const queryClient = useQueryClient();
  const { data: conexoes, isLoading, isError, refetch } = useConexoes();
  const [usuario, setUsuario] = useState('');
  const [mostrarCsv, setMostrarCsv] = useState(false);
  const [csv, setCsv] = useState('');

  // Os gostos importados mudam as estimativas dos Salvos e o resumo do casal.
  const atualizarTelas = () =>
    Promise.all(
      ['conexoes', 'board', 'couple-taste'].map((chave) =>
        queryClient.invalidateQueries({ queryKey: [chave] })
      )
    );

  // Quando a importação do histórico completo termina, as estimativas já foram refeitas.
  const importando = Boolean(conexoes?.letterboxd.importando);
  const importavaAntes = useRef(importando);
  useEffect(() => {
    if (importavaAntes.current && !importando) void atualizarTelas();
    importavaAntes.current = importando;
  }, [importando]);

  const avisarImportacao = (provedor: Provedor, total: number) => {
    if (provedor === 'letterboxd') {
      alerta.sucesso(
        NOMES[provedor],
        `${total} filmes recentes já entraram. Agora vou ler seu histórico completo; leva alguns minutos e as dicas melhoram quando terminar.`
      );
      return;
    }
    if (total === 0) {
      alerta.aviso(NOMES[provedor], 'Conta conectada, mas ainda não encontrei músicas no seu histórico.');
    } else {
      alerta.sucesso(
        NOMES[provedor],
        `${total} músicas no seu histórico. Vou usar isso para acertar nas próximas dicas!`
      );
    }
  };

  const conectarSpotify = useMutation({
    mutationFn: async () => {
      const { data } = await api.get<{ authUrl: string; redirectUri: string }>('/links/spotify/url');
      const resultado = await WebBrowser.openAuthSessionAsync(data.authUrl, data.redirectUri);
      if (resultado.type !== 'success') return null;

      const params = new Map(
        (resultado.url.split('?')[1] ?? '')
          .split('#')[0]
          .split('&')
          .map((par) => par.split('=').map(decodeURIComponent) as [string, string])
      );
      const code = params.get('code');
      if (!code) return null; // a pessoa recusou a autorização no Spotify

      await api.post('/links/spotify/exchange', { code, state: params.get('state') });
      return (await api.post<{ synced: number }>('/links/spotify/sync')).data.synced;
    },
    onSuccess: (total) => {
      if (total !== null) avisarImportacao('spotify', total);
    },
    onError: mostrarErro,
    // Também após erro: a conta pode ter conectado e só a sincronização falhado.
    onSettled: atualizarTelas,
  });

  const conectarLetterboxd = useMutation({
    mutationFn: async () =>
      (await api.post<{ synced: number }>('/links/letterboxd/connect', { username: usuario.trim() }))
        .data.synced,
    onSuccess: (total) => {
      setUsuario('');
      avisarImportacao('letterboxd', total);
    },
    onError: mostrarErro,
    onSettled: atualizarTelas,
  });

  const importarCsv = useMutation({
    mutationFn: async () =>
      (await api.post<{ synced: number }>('/links/letterboxd/import', { data: csv })).data.synced,
    onSuccess: (total) => {
      setCsv('');
      setMostrarCsv(false);
      avisarImportacao('letterboxd', total);
    },
    onError: mostrarErro,
    onSettled: atualizarTelas,
  });

  const sincronizar = useMutation({
    mutationFn: async (provedor: Provedor) =>
      (await api.post<{ synced: number }>(`/links/${provedor}/sync`)).data.synced,
    onSuccess: (total, provedor) => avisarImportacao(provedor, total),
    onError: mostrarErro,
    onSettled: atualizarTelas,
  });

  const desconectar = useMutation({
    mutationFn: async (provedor: Provedor) => {
      await api.delete(`/links/${provedor}`);
    },
    onError: mostrarErro,
    onSettled: atualizarTelas,
  });

  const confirmarDesconexao = (provedor: Provedor) =>
    alerta.confirmar({
      titulo: `Desconectar ${NOMES[provedor]}?`,
      mensagem: 'Os gostos importados dessa conta serão apagados e deixam de influenciar as dicas.',
      icone: 'unlink',
      textoConfirmar: 'Desconectar',
      onConfirmar: () => desconectar.mutate(provedor),
    });

  const ocupado = [conectarSpotify, conectarLetterboxd, importarCsv, sincronizar, desconectar].some(
    ({ isPending }) => isPending
  );
  const sincronizando = (provedor: Provedor) =>
    sincronizar.isPending && sincronizar.variables === provedor;

  const acoesConectado = (provedor: Provedor) => (
    <>
      <BotaoRomantico
        titulo={sincronizando(provedor) ? 'Atualizando...' : 'Atualizar histórico'}
        varianto="secundario"
        onPress={() => sincronizar.mutate(provedor)}
        desabilitado={ocupado}
        estiloBotao={styles.botaoConexao}
        estilo={styles.gradienteConexao}
        estiloTitulo={styles.textoBotaoConexao}
      />
      <TouchableOpacity
        style={styles.acaoSecundaria}
        onPress={() => confirmarDesconexao(provedor)}
        disabled={ocupado}
        accessibilityRole="button"
      >
        <Text style={styles.textoAcaoSecundaria}>Desconectar</Text>
      </TouchableOpacity>
    </>
  );

  const spotify = conexoes?.spotify;
  const letterboxd = conexoes?.letterboxd;
  const estado = (texto: string) =>
    isLoading ? 'Verificando...' : isError ? 'Não foi possível verificar' : texto;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.conteudo}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.cabecalho}>
          <FlorDecorativa cor={colors.amareloPastel} tamanho={28} />
          <Text style={styles.titulo}>Conexões</Text>
          <Text style={styles.subtitulo}>Me contem o que vocês já curtem</Text>
        </View>

        {isError && (
          <TouchableOpacity
            style={styles.acaoSecundaria}
            onPress={() => void refetch()}
            accessibilityRole="button"
          >
            <Text style={styles.textoAcaoSecundaria}>Tentar carregar de novo</Text>
          </TouchableOpacity>
        )}

        <View style={styles.cardConexao}>
          <View style={styles.linhaConexao}>
            <View style={[styles.iconeConexao, styles.iconeLetterboxd]}>
              <FlorDecorativa cor={colors.lilasSuave} tamanho={22} />
            </View>
            <View style={styles.infoConexao}>
              <Text style={styles.nomeConexao}>Letterboxd</Text>
              <Text style={styles.statusConexao}>
                {estado(letterboxd?.username ? `Conectado como @${letterboxd.username}` : 'Não conectado')}
              </Text>
              {letterboxd?.importando && (
                <Text style={styles.statusConexao}>
                  Lendo o histórico completo... {letterboxd.importando.filmes} filmes
                </Text>
              )}
            </View>
          </View>
          <Text style={styles.descricaoConexao}>
            Uso todos os filmes do seu perfil público, com as suas notas, para entender seu gosto e não
            sugerir o que você já viu.
          </Text>

          {letterboxd?.username
            ? acoesConectado('letterboxd')
            : letterboxd && (
                <>
                  <TextInput
                    style={styles.inputLetterboxd}
                    value={usuario}
                    onChangeText={setUsuario}
                    placeholder="Seu nome de usuário"
                    placeholderTextColor={colors.cinzaEscuro}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    accessibilityLabel="Nome de usuário do Letterboxd"
                  />
                  <BotaoRomantico
                    titulo={conectarLetterboxd.isPending ? 'Conectando...' : 'Conectar Letterboxd'}
                    onPress={() => conectarLetterboxd.mutate()}
                    desabilitado={ocupado || !usuario.trim()}
                    estiloBotao={styles.botaoConexao}
                    estilo={styles.gradienteConexao}
                    estiloTitulo={styles.textoBotaoConexao}
                  />
                </>
              )}

          <TouchableOpacity
            style={styles.acaoSecundaria}
            onPress={() => setMostrarCsv((atual) => !atual)}
            accessibilityRole="button"
          >
            <Text style={styles.textoAcaoSecundaria}>
              {mostrarCsv ? 'Fechar importação' : 'Importar por arquivo (CSV)'}
            </Text>
          </TouchableOpacity>
          {mostrarCsv && (
            <>
              <Text style={styles.descricaoConexao}>
                Se a leitura automática do perfil falhar, exporte seus dados no site do Letterboxd e cole
                aqui o conteúdo de ratings.csv ou watched.csv.
              </Text>
              <TextInput
                style={[styles.inputLetterboxd, styles.inputCsv]}
                value={csv}
                onChangeText={setCsv}
                placeholder="Date,Name,Year,Letterboxd URI,Rating"
                placeholderTextColor={colors.cinzaEscuro}
                multiline
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Conteúdo do CSV"
              />
              <BotaoRomantico
                titulo={importarCsv.isPending ? 'Importando...' : 'Importar CSV'}
                varianto="secundario"
                onPress={() => importarCsv.mutate()}
                desabilitado={ocupado || !csv.trim()}
                estiloBotao={styles.botaoConexao}
                estilo={styles.gradienteConexao}
                estiloTitulo={styles.textoBotaoConexao}
              />
            </>
          )}
        </View>

        <View style={styles.cardConexao}>
          <View style={styles.linhaConexao}>
            <View style={[styles.iconeConexao, styles.iconeSpotify]}>
              <Text style={styles.iconeLetra}>♪</Text>
            </View>
            <View style={styles.infoConexao}>
              <Text style={styles.nomeConexao}>Spotify</Text>
              <Text style={styles.statusConexao}>
                {estado(
                  spotify?.connected ? 'Conectado' : spotify?.available ? 'Não conectado' : 'Em breve'
                )}
              </Text>
            </View>
          </View>
          <Text style={styles.descricaoConexao}>
            Uso suas músicas mais ouvidas e as que você tocou por último para descobrir o que combina
            com vocês.
          </Text>
          <View style={styles.avisoPremium} accessibilityRole="text">
            <Text style={styles.textoAvisoPremium}>
              ⚠️ Só dá para conectar com uma conta Spotify Premium. Contas gratuitas não são aceitas
              pelo Spotify.
            </Text>
          </View>
          {spotify?.connected
            ? acoesConectado('spotify')
            : spotify?.available && (
                <BotaoRomantico
                  titulo={conectarSpotify.isPending ? 'Conectando...' : 'Conectar Spotify'}
                  onPress={() => conectarSpotify.mutate()}
                  desabilitado={ocupado}
                  estiloBotao={styles.botaoConexao}
                  estilo={styles.gradienteConexao}
                  estiloTitulo={styles.textoBotaoConexao}
                />
              )}
        </View>

        <Text style={styles.textoRodape}>Feito com amor para vocês dois</Text>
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
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 24,
  },
  cabecalho: {
    alignItems: 'center',
    marginBottom: 20,
  },
  titulo: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.rosaProfundo,
    marginTop: 6,
  },
  subtitulo: {
    fontSize: 14,
    color: colors.cinzaEscuro,
    fontWeight: '600',
  },
  cardConexao: {
    width: '100%',
    backgroundColor: colors.branco,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: colors.cinzaClaro,
    elevation: 3,
    shadowColor: colors.cinzaMedio,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  linhaConexao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  iconeConexao: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconeSpotify: {
    backgroundColor: '#E5F3E7',
  },
  iconeLetterboxd: {
    backgroundColor: '#F0EAF8',
  },
  iconeLetra: {
    color: colors.verdeAzeitona,
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 32,
  },
  infoConexao: {
    flex: 1,
    minWidth: 0,
  },
  nomeConexao: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.preto,
  },
  statusConexao: {
    fontSize: 13,
    color: colors.cinzaEscuro,
    marginTop: 3,
  },
  descricaoConexao: {
    fontSize: 13,
    color: '#6B5B55',
    lineHeight: 19,
    marginBottom: 14,
  },
  avisoPremium: {
    backgroundColor: '#FFF6D6',
    borderColor: colors.amareloPastel,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  textoAvisoPremium: {
    fontSize: 13,
    color: '#6B5B55',
    lineHeight: 19,
  },
  inputLetterboxd: {
    width: '100%',
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.cinzaClaro,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    color: colors.cinzaEscuro,
    backgroundColor: colors.creme,
    fontSize: 13,
  },
  inputCsv: {
    minHeight: 108,
    textAlignVertical: 'top',
  },
  acaoSecundaria: {
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  textoAcaoSecundaria: {
    fontSize: 14,
    fontWeight: '700',
    color: '#A8324A',
  },
  botaoConexao: {
    width: '100%',
  },
  gradienteConexao: {
    width: '100%',
    marginHorizontal: 0,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  textoBotaoConexao: {
    fontSize: 14,
    textAlign: 'center',
  },
  textoRodape: {
    marginTop: 4,
    textAlign: 'center',
    color: colors.cinzaMedio,
    fontSize: 12,
  },
});
