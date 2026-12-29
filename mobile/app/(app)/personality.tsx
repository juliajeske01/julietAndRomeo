import { useCallback, useState } from 'react';
import { View, TouchableOpacity, FlatList, ScrollView, StyleSheet } from 'react-native';
import { Text } from '@/components/Texto';
import { useFocusEffect, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import FlorDecorativa from '@/components/FlorDecorativa';
import { GENEROS_HISTORIAS, GENEROS_MUSICA, type OpcaoGenero } from '@/constants/generos';
import { useConexoes } from '@/lib/conexoes';
import { alerta } from '@/lib/alerta';
import { colors } from '@/constants/colors';

interface Pergunta {
  id: string;
  texto: string;
  dim: 'aventura' | 'social' | 'planejamento' | 'abertura';
  opcoes: { valor: number; label: string; cor: string }[];
}

const PERGUNTAS: Pergunta[] = [
  {
    id: 'q1',
    texto: 'No fim de semana, vocês preferem:',
    dim: 'aventura',
    opcoes: [
      { valor: 1, label: 'Ficar em casa relaxando', cor: colors.lilasSuave },
      { valor: 3, label: 'Um passeio tranquilo', cor: colors.amareloPastel },
      { valor: 5, label: 'Uma aventura ou viagem inesperada', cor: colors.rosaProfundo },
    ],
  },
  {
    id: 'q2',
    texto: 'Em relação a sociais:',
    dim: 'social',
    opcoes: [
      { valor: 1, label: 'Apenas vocês dois', cor: colors.verdeAzeitona },
      { valor: 3, label: 'Poucos amigos próximos', cor: colors.amareloPastel },
      { valor: 5, label: 'Festas e muitas pessoas', cor: colors.rosaProfundo },
    ],
  },
  {
    id: 'q3',
    texto: 'Planejar o futuro:',
    dim: 'planejamento',
    opcoes: [
      { valor: 1, label: 'Deixar rolar solto', cor: colors.lilasSuave },
      { valor: 3, label: 'Alguns planos gerais', cor: colors.amareloPastel },
      { valor: 5, label: 'Tudo organizado com antecedência', cor: colors.verdeAzeitona },
    ],
  },
  {
    id: 'q4',
    texto: 'Novas experiências (comida, música, filmes):',
    dim: 'abertura',
    opcoes: [
      { valor: 1, label: 'O que já conhecemos e gostamos', cor: colors.verdeAzeitona },
      { valor: 3, label: 'Tentar de vez em quando', cor: colors.amareloPastel },
      { valor: 5, label: 'Sempre buscar algo novo', cor: colors.rosaProfundo },
    ],
  },
];

type ChaveGenero = 'historias' | 'evita' | 'musica';

interface PerguntaGenero {
  chave: ChaveGenero;
  texto: string;
  ajuda: string;
  maximo: number;
  opcional?: boolean;
  opcoes: OpcaoGenero[];
}

const PERGUNTAS_GENERO: PerguntaGenero[] = [
  {
    chave: 'historias',
    texto: 'Que histórias você mais curte em filmes, séries e livros?',
    ajuda: 'Escolha até 3',
    maximo: 3,
    opcoes: GENEROS_HISTORIAS,
  },
  {
    chave: 'evita',
    texto: 'E quais você prefere evitar?',
    ajuda: 'Opcional, escolha até 3',
    maximo: 3,
    opcional: true,
    opcoes: GENEROS_HISTORIAS,
  },
  {
    chave: 'musica',
    texto: 'O que não pode faltar na sua playlist?',
    ajuda: 'Escolha até 3',
    maximo: 3,
    opcoes: GENEROS_MUSICA,
  },
];

const TOTAL_PERGUNTAS = PERGUNTAS.length + PERGUNTAS_GENERO.length;
const GENEROS_VAZIOS: Record<ChaveGenero, string[]> = { historias: [], evita: [], musica: [] };

export default function PersonalityScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  const [respostas, setRespostas] = useState<Record<string, number>>({});
  const [generos, setGeneros] = useState(GENEROS_VAZIOS);
  const { data: conexoes } = useConexoes();
  const [perguntaAtual, setPerguntaAtual] = useState(0);
  const [carregando, setCarregando] = useState(false);

  // A aba continua montada: ao sair, zera para o quiz recomeçar do início na próxima vez.
  useFocusEffect(
    useCallback(
      () => () => {
        setRespostas({});
        setGeneros(GENEROS_VAZIOS);
        setPerguntaAtual(0);
      },
      []
    )
  );

  // Primeiro as perguntas de personalidade, depois as de gênero.
  const pergunta = PERGUNTAS[perguntaAtual] as Pergunta | undefined;
  const perguntaGenero = PERGUNTAS_GENERO[perguntaAtual - PERGUNTAS.length] as
    | PerguntaGenero
    | undefined;
  const respondida = pergunta
    ? pergunta.id in respostas
    : !!perguntaGenero && (perguntaGenero.opcional || generos[perguntaGenero.chave].length > 0);
  const ultima = perguntaAtual === TOTAL_PERGUNTAS - 1;

  const selecionar = (id: string, valor: number) => {
    setRespostas((prev) => ({ ...prev, [id]: valor }));
  };

  const alternarGenero = ({ chave, maximo }: PerguntaGenero, id: string) => {
    setGeneros((prev) => {
      const atuais = prev[chave];
      if (atuais.includes(id)) return { ...prev, [chave]: atuais.filter((g) => g !== id) };
      return atuais.length < maximo ? { ...prev, [chave]: [...atuais, id] } : prev;
    });
  };

  const proximo = () => {
    if (!respondida) {
      alerta.aviso('Escolha uma opção', 'Selecione uma resposta antes de continuar.');
      return;
    }
    if (!ultima) {
      setPerguntaAtual((p) => p + 1);
    } else {
      finalizar();
    }
  };

  const finalizar = async () => {
    setCarregando(true);
    try {
      const responses = PERGUNTAS.map((p) => ({
        questionId: p.id,
        value: respostas[p.id] ?? 0,
      }));
      const { data } = await api.post<{ personality: object }>('/personality', {
        responses,
        generos: { gosta: [...generos.historias, ...generos.musica], evita: generos.evita },
      });
      queryClient.setQueryData(['personality', userId], data.personality);
      // Estimativas dos Salvos e compatibilidade são recalculadas no servidor.
      void queryClient.invalidateQueries({ queryKey: ['board'] });
      void queryClient.invalidateQueries({ queryKey: ['couple'] });
      router.replace('/(app)/couple');

      if (conexoes && !conexoes.spotify.connected && !conexoes.letterboxd.username) {
        alerta.confirmar({
          titulo: 'Quiz salvo!',
          mensagem: conexoes.spotify.available
            ? 'Quer dicas ainda melhores? Conecte seu Letterboxd e seu Spotify para eu conhecer o que você já viu e ouviu.'
            : 'Quer dicas ainda melhores? Conecte seu Letterboxd para eu conhecer o que você já viu.',
          icone: 'link',
          textoConfirmar: 'Conectar',
          textoCancelar: 'Agora não',
          onConfirmar: () => router.navigate('/(app)/links'),
        });
      }
    } catch (error: any) {
      alerta.erro('Erro', error.response?.data?.error || 'Não foi possível salvar o quiz');
    } finally {
      setCarregando(false);
    }
  };

  const progresso = ((perguntaAtual + 1) / TOTAL_PERGUNTAS) * 100;

  return (
    <View style={styles.container}>
      <View style={styles.progressoContainer}>
        <Text style={styles.progressoTexto}>
          Pergunta {perguntaAtual + 1} de {TOTAL_PERGUNTAS}
        </Text>
        <View style={styles.barraProgresso}>
          <View style={{ height: 8, backgroundColor: colors.rosaProfundo, width: `${progresso}%`, borderRadius: 4 }} />
        </View>
      </View>

      <View style={styles.conteudo}>
        {pergunta && (
          <>
            <Text style={styles.textoPergunta}>{pergunta.texto}</Text>

            <FlatList
              data={pergunta.opcoes}
              keyExtractor={(item) => String(item.valor)}
              renderItem={({ item }) => {
                const selecionada = respostas[pergunta.id] === item.valor;
                return (
                  <TouchableOpacity
                    style={[styles.opcao, selecionada && styles.opcaoSelecionada, { borderColor: selecionada ? item.cor : colors.cinzaClaro }]}
                    onPress={() => selecionar(pergunta.id, item.valor)}
                  >
                    <FlorDecorativa cor={item.cor} tamanho={14} />
                    <Text style={[styles.textoOpcao, selecionada && { color: item.cor, fontWeight: '700' }]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              }}
              contentContainerStyle={styles.listaConteudo}
            />
          </>
        )}

        {perguntaGenero && (
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.textoPergunta}>{perguntaGenero.texto}</Text>
            <Text style={styles.ajuda}>{perguntaGenero.ajuda}</Text>
            <View style={styles.generos}>
              {perguntaGenero.opcoes
                // Não faz sentido evitar o que a pessoa acabou de dizer que ama.
                .filter(({ id }) => perguntaGenero.chave !== 'evita' || !generos.historias.includes(id))
                .map(({ id, label }) => {
                  const escolhidos = generos[perguntaGenero.chave];
                  const selecionado = escolhidos.includes(id);
                  const bloqueado = !selecionado && escolhidos.length >= perguntaGenero.maximo;
                  return (
                    <TouchableOpacity
                      key={id}
                      style={[
                        styles.genero,
                        selecionado && styles.generoSelecionado,
                        bloqueado && styles.generoBloqueado,
                      ]}
                      onPress={() => alternarGenero(perguntaGenero, id)}
                      disabled={bloqueado}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selecionado, disabled: bloqueado }}
                    >
                      <Text style={[styles.textoGenero, selecionado && styles.textoGeneroSelecionado]}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </View>
          </ScrollView>
        )}
      </View>

      <TouchableOpacity style={styles.botaoProximo} onPress={proximo} disabled={carregando}>
        <Text style={styles.textoBotao}>
          {carregando ? 'Salvando...' : !ultima ? 'Próximo' : 'Finalizar quiz'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
const styles = StyleSheet.create({
  ajuda: {
    marginTop: -12,
    marginBottom: 20,
    fontSize: 14,
    color: '#6B5B55',
    textAlign: 'center',
  },
  generos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    paddingBottom: 16,
  },
  genero: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#F3E4D3',
    backgroundColor: '#FFFAF1',
  },
  generoSelecionado: {
    borderColor: colors.rosaProfundo,
    backgroundColor: colors.rosaProfundo,
  },
  generoBloqueado: {
    opacity: 0.45,
  },
  textoGenero: {
    fontSize: 15,
    fontWeight: '600',
    color: '#4A3F3B',
  },
  textoGeneroSelecionado: {
    color: colors.branco,
  },
  container: {
    flex: 1,
    backgroundColor: colors.creme,
    paddingHorizontal: 24,
    paddingTop: 40,
  },
  progressoContainer: {
    marginBottom: 24,
  },
  progressoTexto: {
    fontSize: 14,
    color: colors.cinzaEscuro,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  barraProgresso: {
    height: 8,
    backgroundColor: colors.cinzaClaro,
    borderRadius: 4,
    overflow: 'hidden',
  },
  conteudo: {
    flex: 1,
  },
  textoPergunta: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.rosaProfundo,
    marginBottom: 24,
    textAlign: 'center',
    lineHeight: 30,
  },
  listaConteudo: {
    paddingBottom: 20,
    gap: 12,
  },
  opcao: {
    backgroundColor: colors.branco,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    elevation: 2,
    shadowColor: colors.cinzaMedio,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  opcaoSelecionada: {
    borderWidth: 2,
    backgroundColor: colors.cinzaClaro,
  },
  textoOpcao: {
    fontSize: 15,
    color: colors.preto,
    flex: 1,
  },
  botaoProximo: {
    backgroundColor: colors.rosaProfundo,
    borderRadius: 28,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 20,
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
});