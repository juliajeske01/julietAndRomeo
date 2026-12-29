import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Text } from '@/components/Texto';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import CardItemBoard, { type BoardItem } from '@/components/CardItemBoard';
import ModalConfirmacao from '@/components/ModalConfirmacao';
import { colors } from '@/constants/colors';

interface BoardItemResponse extends Omit<BoardItem, 'partnerEstimate'> {
  estimates: { userId: string; estimatedLikePct: number; justification?: string | null }[];
}

const FUNDO_CABECALHO = '#FFF0E4';
const ALTURA_CURVA = 26;

export default function SalvosScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const { user, couple } = useAuthStore();
  const [atualizando, setAtualizando] = useState(false);
  const [itemParaRemover, setItemParaRemover] = useState<BoardItem | null>(null);
  const nomeParceiro = couple?.members?.find((m) => m.userId !== user?.id)?.user.name ?? 'Seu par';

  const remocao = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/board/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['board'] });
      setItemParaRemover(null);
    },
  });

  const { data, isLoading, isError, refetch } = useQuery<BoardItem[]>({
    queryKey: ['board'],
    queryFn: async () => {
      const resp = await api.get<{ board: BoardItemResponse[] }>('/board');
      return resp.data.board.map((item) => ({
        ...item,
        partnerEstimate: item.estimates.find((e) => e.userId !== user?.id) ?? null,
      }));
    },
    enabled: !!couple,
  });

  if (!couple) {
    return null;
  }

  const atualizar = async () => {
    setAtualizando(true);
    await refetch();
    setAtualizando(false);
  };

  const pedirRemocao = (item: BoardItem) => {
    remocao.reset(); // limpa o erro de uma tentativa anterior
    setItemParaRemover(item);
  };

  return (
    <View style={styles.container}>
      <View style={[styles.cabecalho, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity
          style={styles.botaoAdicionar}
          onPress={() => router.push('./board/adicionar')}
          accessibilityRole="button"
        >
          <Ionicons name="add" size={20} color={colors.branco} />
          <Text style={styles.textoBotao}>Adicionar</Text>
        </TouchableOpacity>

        <Text style={styles.saudacao} numberOfLines={1}>
          Olá{user?.name ? `, ${user.name}` : ''}
        </Text>
        <View style={styles.tituloLinha}>
          <Text style={styles.titulo} accessibilityRole="header">Salvos</Text>
          <Ionicons name="sparkles" size={16} color="#F2C14E" />
        </View>
        <Text style={styles.subtitulo}>O que vocês querem salvar pra depois?</Text>
      </View>

      <Svg width={width} height={ALTURA_CURVA}>
        <Path
          d={`M0 0 Q${width / 2} ${ALTURA_CURVA * 2 - 4} ${width} 0`}
          fill={FUNDO_CABECALHO}
          stroke={colors.rosaProfundo}
          strokeWidth={2}
        />
      </Svg>

      <FlatList
        data={data ?? []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <CardItemBoard
            item={item}
            nomeParceiro={nomeParceiro}
            onRemover={() => pedirRemocao(item)}
          />
        )}
        refreshing={atualizando}
        onRefresh={atualizar}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listaConteudo}
        ListEmptyComponent={
          <View style={styles.vazio}>
            {isLoading ? (
              <ActivityIndicator color={colors.rosaProfundo} />
            ) : isError ? (
              <Text style={styles.vazioTexto}>
                Não foi possível carregar os salvos. Puxe para baixo para tentar de novo.
              </Text>
            ) : (
              <>
                <Ionicons name="heart-outline" size={56} color={colors.rosaSuave} />
                <Text style={styles.vazioTitulo}>Nada na lista de vocês ainda?</Text>
                <Text style={styles.vazioTexto}>
                  Tudo bem, toda história de amor começa com uma página em branco. Passem em
                  Recomendar que eu dou algumas dicas!
                </Text>
                <TouchableOpacity
                  style={styles.botaoVazio}
                  onPress={() => router.navigate('/(app)/recommend')}
                  accessibilityRole="button"
                >
                  <Ionicons name="sparkles" size={18} color={colors.branco} />
                  <Text style={styles.textoBotao}>Quero dicas</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        }
      />

      {itemParaRemover && (
        <ModalConfirmacao
          titulo="Remover dos Salvos?"
          mensagem={`“${itemParaRemover.title}” sairá da lista de vocês dois.`}
          textoConfirmar="Remover"
          carregando={remocao.isPending}
          erro={
            remocao.error
              ? (isAxiosError<{ error?: string }>(remocao.error) &&
                  remocao.error.response?.data?.error) ||
                'Não foi possível remover. Tente novamente.'
              : null
          }
          onConfirmar={() => remocao.mutate(itemParaRemover.id)}
          onCancelar={() => setItemParaRemover(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.creme,
  },
  cabecalho: {
    backgroundColor: FUNDO_CABECALHO,
    paddingHorizontal: 24,
    paddingBottom: 8,
  },
  botaoAdicionar: {
    alignSelf: 'flex-end',
    marginBottom: 14,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: colors.rosaProfundo,
  },
  textoBotao: {
    color: colors.branco,
    fontSize: 15,
    fontWeight: '700',
  },
  saudacao: {
    fontSize: 14,
    color: '#6B5B55',
  },
  tituloLinha: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 2,
  },
  titulo: {
    fontSize: 36,
    lineHeight: 44,
    color: '#C9405A',
    fontWeight: '700',
  },
  subtitulo: {
    marginTop: 4,
    fontSize: 15,
    color: '#4A3F3B',
  },
  listaConteudo: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
  },
  vazio: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 36,
  },
  vazioTitulo: {
    marginTop: 14,
    marginBottom: 8,
    fontSize: 20,
    fontWeight: '700',
    color: '#C9405A',
    textAlign: 'center',
  },
  botaoVazio: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 22,
    paddingHorizontal: 24,
    borderRadius: 23,
    backgroundColor: colors.rosaProfundo,
  },
  vazioTexto: {
    fontSize: 15,
    lineHeight: 22,
    color: '#6B5B55',
    textAlign: 'center',
  },
});
