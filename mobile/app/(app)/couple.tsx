import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text } from '@/components/Texto';
import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useRouter } from 'expo-router';
import { api } from '@/lib/api';
import { Couple, useAuthStore } from '@/lib/store';
import FlorDecorativa from '@/components/FlorDecorativa';
import PercentualAfinidade from '@/components/PercentualAfinidade';
import { colors } from '@/constants/colors';

interface CoupleTasteSummary {
  ready: boolean;
  score: number | null;
  category: { title: string; emoji: string; description: string } | null;
  sharedGenres: string[];
  sharedItems: string[];
  profiles: Array<{
    userId: string;
    name: string;
    itemCount: number;
    byType: Record<string, number>;
    favoriteTypes: string[];
    topGenres: string[];
  }>;
}

export default function CoupleScreen() {
  const router = useRouter();
  const { couple, user, token, logout, setCouple } = useAuthStore();
  const [authReady, setAuthReady] = useState(useAuthStore.persist.hasHydrated());

  useEffect(() => {
    if (useAuthStore.persist.hasHydrated()) {
      setAuthReady(true);
      return;
    }

    return useAuthStore.persist.onFinishHydration(() => setAuthReady(true));
  }, []);

  const { data, error, isLoading, refetch } = useQuery<Couple>({
    queryKey: ['couple', user?.id ?? 'current'],
    queryFn: async ({ signal }) => {
      const resp = await api.get<{ couple: Couple }>('/couple', {
        timeout: 15_000,
        signal,
      });
      return resp.data.couple;
    },
    enabled: authReady && !!token,
    retry: false,
  });

  const tasteQuery = useQuery<CoupleTasteSummary>({
    queryKey: ['couple-taste', user?.id],
    queryFn: async () => {
      const response = await api.get<CoupleTasteSummary>('/couple/taste');
      return response.data;
    },
    enabled: authReady && !!token && (data?.members.length ?? 0) === 2,
    retry: false,
  });

  useEffect(() => {
    if (data) setCouple(data);
  }, [data, setCouple]);

  const errorStatus = isAxiosError(error) ? error.response?.status : undefined;

  useEffect(() => {
    if (!authReady) return;

    if (!token || errorStatus === 401) {
      if (errorStatus === 401) logout();
      router.replace('/(auth)/login');
    }
  }, [authReady, errorStatus, logout, router, token]);

  const parceiro = data?.members?.find((m) => m.userId !== user?.id)
    ?? couple?.members?.find((m) => m.userId !== user?.id);

  if (!authReady || (!!token && isLoading)) {
    return (
      <View style={[styles.container, styles.estadoContainer]}>
        <ActivityIndicator size="large" color={colors.rosaProfundo} />
        <Text style={styles.estadoTexto}>
          {authReady ? 'Carregando perfil do casal...' : 'Restaurando sessão...'}
        </Text>
      </View>
    );
  }

  if (!token || errorStatus === 401) {
    return (
      <View style={[styles.container, styles.estadoContainer]}>
        <Text style={styles.estadoTitulo}>Sessão necessária</Text>
        <Text style={styles.estadoTexto}>Entre novamente para carregar seu perfil.</Text>
        <TouchableOpacity
          style={styles.botaoEstado}
          onPress={() => router.replace('/(auth)/login')}
        >
          <Text style={styles.botaoEstadoTexto}>Ir para login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (errorStatus === 404) {
    return (
      <View style={[styles.container, styles.estadoContainer]}>
        <Text style={styles.estadoTitulo}>Perfil de casal não encontrado</Text>
        <Text style={styles.estadoTexto}>
          Crie um casal ou conecte-se ao convite do seu par.
        </Text>
        <TouchableOpacity
          style={styles.botaoEstado}
          onPress={() => router.replace('/(auth)/pair')}
        >
          <Text style={styles.botaoEstadoTexto}>Configurar casal</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (error || !data) {
    const message = isAxiosError<{ error?: string }>(error)
      ? error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
        ? 'O servidor demorou para responder. Verifique a conexão e tente novamente.'
        : error.response?.data?.error ?? 'Não foi possível carregar o perfil do casal.'
      : 'Não foi possível carregar o perfil do casal.';

    return (
      <View style={[styles.container, styles.estadoContainer]}>
        <Text style={styles.estadoTitulo}>Falha ao carregar o perfil</Text>
        <Text style={styles.estadoTexto}>{message}</Text>
        <TouchableOpacity
          style={styles.botaoEstado}
          onPress={() => void refetch()}
        >
          <Text style={styles.botaoEstadoTexto}>Tentar novamente</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const score = data?.compatibility?.score ?? 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.conteudo}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.cabecalho}>
        <FlorDecorativa cor={colors.amareloPastel} tamanho={28} />
        <Text style={styles.titulo}>Nosso Casal</Text>
        <FlorDecorativa cor={colors.amareloPastel} tamanho={28} />
      </View>

      <View style={styles.scoreContainer}>
        <Text style={styles.rotuloScore}>Compatibilidade</Text>
        <View style={styles.circle}>
          <Text style={styles.scoreValor}>{score}</Text>
          <Text style={styles.scoreSinal}>%</Text>
        </View>
        <Text style={styles.descricaoScore}>
          {score >= 80
            ? 'Vocês têm muita afinidade!'
            : score >= 50
            ? 'Uma boa sintonia entre vocês.'
            : 'Opostos se atraem — e isso é lindo.'}
        </Text>
      </View>

      {parceiro && (
        <View style={styles.tasteCard}>
          <Text style={styles.tasteEyebrow}>SEU WRAPPED A DOIS</Text>
          <Text style={styles.tasteTitle}>Vibe cultural</Text>
          {tasteQuery.isLoading ? (
            <ActivityIndicator color={colors.rosaProfundo} />
          ) : tasteQuery.data?.ready && tasteQuery.data.category ? (
            <>
              <View style={styles.vibeHeader}>
                <Text style={styles.vibeEmoji}>{tasteQuery.data.category.emoji}</Text>
                <View style={styles.vibeCopy}>
                  <Text style={styles.vibeName}>{tasteQuery.data.category.title}</Text>
                  <Text style={styles.vibeDescription}>
                    {tasteQuery.data.category.description}
                  </Text>
                </View>
              </View>
              <View style={styles.tasteScoreRow}>
                <Text style={styles.tasteScoreLabel}>Afinidade de gostos</Text>
                <Text style={styles.tasteScoreValue}>{tasteQuery.data.score}%</Text>
              </View>
              <View style={styles.scoreTrack}>
                <View
                  style={[
                    styles.scoreProgress,
                    { width: `${tasteQuery.data.score ?? 0}%` },
                  ]}
                />
              </View>
              {tasteQuery.data.sharedGenres.length > 0 && (
                <>
                  <Text style={styles.sharedLabel}>Gêneros em comum</Text>
                  <View style={styles.genreChips}>
                    {tasteQuery.data.sharedGenres.map((genre) => (
                      <Text key={genre} style={styles.genreChip}>{genre}</Text>
                    ))}
                  </View>
                </>
              )}
              {tasteQuery.data.sharedItems.length > 0 && (
                <Text style={styles.sharedItems}>
                  Também gostam de: {tasteQuery.data.sharedItems.join(', ')}
                </Text>
              )}
              <Text style={styles.tasteCounts}>
                {tasteQuery.data.profiles
                  .map((profile) => `${profile.name}: ${profile.itemCount} favoritos`)
                  .join('  ·  ')}
              </Text>
            </>
          ) : tasteQuery.error ? (
            <Text style={styles.tasteEmpty}>
              Não foi possível atualizar o resumo cultural. Tente novamente mais tarde.
            </Text>
          ) : (
            <>
              <Text style={styles.tasteEmpty}>
                Conectem o Spotify ou importem o Letterboxd para descobrir a vibe de vocês.
              </Text>
              <TouchableOpacity
                style={styles.tasteAction}
                onPress={() => router.push('/(app)/links')}
              >
                <Text style={styles.tasteActionText}>Adicionar gostos</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      )}

      <View style={styles.membros}>
        <View style={styles.membro}>
          <Text style={styles.nomeMembro}>{user?.name ?? 'Você'}</Text>
          <PercentualAfinidade percentual={50} rotulo="Seu perfil" cor={colors.rosaProfundo} tamanho="pequeno" />
        </View>
        <View style={styles.membro}>
          <Text style={styles.nomeMembro}>{parceiro?.user?.name ?? 'Seu par'}</Text>
          <PercentualAfinidade percentual={50} rotulo="Perfil do par" cor={colors.verdeAzeitona} tamanho="pequeno" />
        </View>
      </View>

      <View style={styles.fatores}>
        <Text style={styles.tituloFatores}>Como vocês se complementam</Text>
        <View style={styles.listaFatores}>
          {(data?.compatibility?.factors?.dimensao ?? []).map((f: any, i: number) => (
            <View key={i} style={styles.fatorItem}>
              <Text style={styles.fatorNome}>{f.nome}</Text>
              <Text style={styles.fatorDif}>Diferença: {f.diferenca}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.creme,
  },
  conteudo: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 32,
  },
  cabecalho: {
    alignItems: 'center',
    marginBottom: 32,
  },
  titulo: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.rosaProfundo,
    marginVertical: 12,
  },
  scoreContainer: {
    alignItems: 'center',
    backgroundColor: colors.branco,
    borderRadius: 30,
    padding: 24,
    marginBottom: 28,
    borderWidth: 2,
    borderColor: colors.cinzaClaro,
    elevation: 4,
    shadowColor: colors.rosaProfundo,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
  tasteCard: {
    padding: 18,
    marginBottom: 24,
    borderRadius: 24,
    backgroundColor: '#FFF8E8',
    borderWidth: 1.5,
    borderColor: colors.amareloPastel,
  },
  tasteEyebrow: {
    color: colors.verdeEscuro,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  tasteTitle: {
    marginTop: 4,
    marginBottom: 14,
    color: colors.rosaProfundo,
    fontSize: 22,
    fontWeight: '800',
  },
  vibeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  vibeEmoji: {
    fontSize: 36,
  },
  vibeCopy: {
    flex: 1,
  },
  vibeName: {
    color: colors.preto,
    fontSize: 18,
    fontWeight: '800',
  },
  vibeDescription: {
    marginTop: 4,
    color: colors.cinzaEscuro,
    fontSize: 13,
    lineHeight: 18,
  },
  tasteScoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
  },
  tasteScoreLabel: {
    color: colors.cinzaEscuro,
    fontSize: 13,
    fontWeight: '700',
  },
  tasteScoreValue: {
    color: colors.rosaProfundo,
    fontSize: 20,
    fontWeight: '900',
  },
  scoreTrack: {
    height: 8,
    marginTop: 7,
    overflow: 'hidden',
    borderRadius: 4,
    backgroundColor: colors.rosaSuave,
  },
  scoreProgress: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.rosaProfundo,
  },
  sharedLabel: {
    marginTop: 14,
    marginBottom: 8,
    color: colors.cinzaEscuro,
    fontSize: 12,
    fontWeight: '800',
  },
  genreChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  genreChip: {
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: colors.lilasSuave,
    color: colors.preto,
    fontSize: 12,
    fontWeight: '700',
  },
  sharedItems: {
    marginTop: 12,
    color: colors.cinzaEscuro,
    fontSize: 12,
    lineHeight: 18,
  },
  tasteCounts: {
    marginTop: 12,
    color: colors.cinzaMedio,
    fontSize: 11,
    lineHeight: 16,
  },
  tasteEmpty: {
    color: colors.cinzaEscuro,
    fontSize: 14,
    lineHeight: 20,
  },
  tasteAction: {
    alignSelf: 'flex-start',
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 18,
    backgroundColor: colors.rosaProfundo,
  },
  tasteActionText: {
    color: colors.branco,
    fontSize: 13,
    fontWeight: '800',
  },
  rotuloScore: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.rosaProfundo,
    marginBottom: 12,
  },
  circle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.amareloPastel,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: colors.branco,
  },
  scoreValor: {
    fontSize: 42,
    fontWeight: '900',
    color: colors.rosaProfundo,
  },
  scoreSinal: {
    fontSize: 20,
    color: colors.rosaProfundo,
    fontWeight: '700',
  },
  descricaoScore: {
    marginTop: 14,
    fontSize: 15,
    color: colors.cinzaEscuro,
    textAlign: 'center',
    fontWeight: '600',
  },
  membros: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  membro: {
    flex: 1,
    alignItems: 'center',
    gap: 10,
  },
  nomeMembro: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.preto,
  },
  fatores: {
    marginTop: 16,
  },
  tituloFatores: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.rosaProfundo,
    marginBottom: 12,
  },
  listaFatores: {
    gap: 10,
  },
  fatorItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.branco,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cinzaClaro,
  },
  fatorNome: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.cinzaEscuro,
  },
  fatorDif: {
    fontSize: 15,
    color: colors.rosaProfundo,
    fontWeight: '700',
  },
  carregando: {
    fontSize: 16,
    color: colors.cinzaEscuro,
    marginTop: 40,
  },
  estadoContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  estadoTitulo: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.rosaProfundo,
    textAlign: 'center',
  },
  estadoTexto: {
    fontSize: 16,
    color: colors.cinzaEscuro,
    textAlign: 'center',
    marginTop: 12,
  },
  botaoEstado: {
    marginTop: 20,
    borderRadius: 24,
    backgroundColor: colors.rosaProfundo,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  botaoEstadoTexto: {
    color: colors.branco,
    fontWeight: '700',
  },
});