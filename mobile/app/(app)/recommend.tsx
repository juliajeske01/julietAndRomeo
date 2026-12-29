import { useEffect, useRef, useState } from 'react';
import { View, TouchableOpacity, ScrollView, StyleSheet, Animated } from 'react-native';
import { Text } from '@/components/Texto';
import { useRouter } from 'expo-router';
import { isAxiosError } from 'axios';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import FlorDecorativa from '@/components/FlorDecorativa';
import ChipTipo from '@/components/ChipTipo';
import PercentualAfinidade from '@/components/PercentualAfinidade';
import { alerta } from '@/lib/alerta';
import { colors } from '@/constants/colors';

type Tipo = 'MOVIE' | 'SERIE' | 'BOOK' | 'MUSIC';

interface Titulo {
  id: string;
  type: Tipo;
  title: string;
}

interface Recomendacao {
  item: Titulo | null;
  scoreCasais?: number;
  needsQuiz: boolean;
  reason: string;
}

const TIPOS: Tipo[] = ['MOVIE', 'SERIE', 'BOOK', 'MUSIC'];
const DURACAO_MINIMA_SORTEIO = 1200;

const mensagemErro = (error: unknown, padrao: string) =>
  (isAxiosError<{ error?: string }>(error) && error.response?.data?.error) || padrao;

export default function RecommendScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const [tipoFiltro, setTipoFiltro] = useState<Tipo | null>(null);
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const sorteio = useMutation({
    mutationFn: async (exclude?: string) => {
      const [resp] = await Promise.all([
        api.get<Recomendacao>('/recommend', {
          params: { type: tipoFiltro ?? undefined, exclude },
        }),
        new Promise<void>((resolve) => setTimeout(() => resolve(), DURACAO_MINIMA_SORTEIO)),
      ]);
      return resp.data;
    },
  });

  const salvar = useMutation({
    mutationFn: async (titulo: Titulo) => {
      await api.post('/board', {
        type: titulo.type,
        externalId: titulo.id,
        title: titulo.title,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['board'] });
    },
    onError: (error) => {
      alerta.erro('Não foi possível salvar', mensagemErro(error, 'Tente novamente.'));
    },
  });

  const sorteando = sorteio.isPending;

  useEffect(() => {
    if (!sorteando) return;
    const pulso = Animated.loop(
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 1.1, duration: 300, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
      ])
    );
    pulso.start();
    return () => {
      pulso.stop();
      scaleAnim.setValue(1);
    };
  }, [scaleAnim, sorteando]);

  if (!user) return null;

  const dica = sorteando ? undefined : sorteio.data;
  const item = dica?.item;

  const sortear = () => {
    salvar.reset();
    sorteio.mutate(item?.id);
  };

  const filtrar = (tipo: Tipo) => {
    setTipoFiltro(tipo === tipoFiltro ? null : tipo);
    sorteio.reset();
    salvar.reset();
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.conteudo}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.cabecalho}>
        <FlorDecorativa cor={colors.amareloPastel} tamanho={28} />
        <Text style={styles.titulo}>Me Recomende</Text>
        <FlorDecorativa cor={colors.amareloPastel} tamanho={28} />
      </View>

      <View style={styles.filtros}>
        {TIPOS.map((tipo) => (
          <TouchableOpacity
            key={tipo}
            style={[styles.chipFiltro, tipoFiltro === tipo && styles.chipFiltroAtivo]}
            onPress={() => filtrar(tipo)}
            disabled={sorteando}
          >
            <ChipTipo tipo={tipo} tamanho="pequeno" />
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.sorteioContainer}>
        <Animated.View style={[styles.botaoSorteio, { transform: [{ scale: scaleAnim }] }]}>
          <TouchableOpacity style={styles.botaoSorteioInterno} onPress={sortear} disabled={sorteando}>
            <Text style={styles.textoSorteio}>
              {sorteando ? 'Sorteando...' : item ? 'Sortear outro' : 'Sortear para nós'}
            </Text>
            <FlorDecorativa cor={colors.amareloPastel} tamanho={20} />
          </TouchableOpacity>
        </Animated.View>
      </View>

      {dica && item ? (
        <View style={styles.resultado}>
          <View style={styles.cardResultado}>
            <ChipTipo tipo={item.type} />
            <Text style={styles.tituloItem}>{item.title}</Text>
            <View style={styles.rowScore}>
              <PercentualAfinidade percentual={dica.scoreCasais ?? 0} rotulo="Score do casal" cor={colors.rosaProfundo} tamanho="medio" />
            </View>
            <Text style={styles.motivo}>{dica.reason}</Text>
            <TouchableOpacity
              style={[styles.botaoSalvar, (salvar.isPending || salvar.isSuccess) && styles.desabilitado]}
              onPress={() => salvar.mutate(item)}
              disabled={salvar.isPending || salvar.isSuccess}
              accessibilityRole="button"
            >
              <Ionicons name={salvar.isSuccess ? 'checkmark' : 'heart'} size={18} color={colors.branco} />
              <Text style={styles.textoSalvar}>
                {salvar.isPending ? 'Salvando...' : salvar.isSuccess ? 'Está nos Salvos' : 'Salvar para depois'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : !sorteando ? (
        <View style={styles.vazio}>
          <Text style={styles.vazioTexto}>
            {sorteio.error
              ? mensagemErro(sorteio.error, 'Não foi possível buscar uma dica. Tente novamente.')
              : dica?.reason ?? 'Toque em "Sortear para nós" e eu escolho algo com base no quiz de vocês.'}
          </Text>
          {dica?.needsQuiz && (
            <TouchableOpacity
              style={styles.botaoSalvar}
              onPress={() => router.navigate('/(app)/personality')}
              accessibilityRole="button"
            >
              <Text style={styles.textoSalvar}>Fazer o quiz</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.creme,
  },
  conteudo: {
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 32,
  },
  cabecalho: {
    alignItems: 'center',
    marginBottom: 24,
  },
  titulo: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.rosaProfundo,
    marginVertical: 12,
  },
  filtros: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 24,
    justifyContent: 'center',
  },
  chipFiltro: {
    backgroundColor: colors.cinzaClaro,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipFiltroAtivo: {
    backgroundColor: colors.rosaProfundo,
  },
  sorteioContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  botaoSorteio: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: colors.rosaProfundo,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: colors.rosaProfundo,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    marginBottom: 12,
  },
  botaoSorteioInterno: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  textoSorteio: {
    color: colors.branco,
    fontSize: 16,
    fontWeight: '800',
  },
  resultado: {
    alignItems: 'center',
    gap: 16,
  },
  cardResultado: {
    backgroundColor: colors.branco,
    borderRadius: 26,
    padding: 22,
    alignItems: 'center',
    width: '100%',
    borderWidth: 2,
    borderColor: colors.amareloPastel,
    elevation: 6,
    shadowColor: colors.rosaProfundo,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
  },
  tituloItem: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.preto,
    textAlign: 'center',
    marginVertical: 10,
  },
  rowScore: {
    marginVertical: 10,
  },
  motivo: {
    fontSize: 14,
    color: colors.cinzaEscuro,
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: 8,
  },
  botaoSalvar: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 18,
    paddingHorizontal: 24,
    borderRadius: 23,
    backgroundColor: colors.rosaProfundo,
  },
  desabilitado: {
    opacity: 0.6,
  },
  textoSalvar: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.branco,
  },
  vazio: {
    alignItems: 'center',
    marginTop: 60,
    paddingHorizontal: 32,
  },
  vazioTexto: {
    fontSize: 16,
    color: colors.cinzaEscuro,
    textAlign: 'center',
  },
});