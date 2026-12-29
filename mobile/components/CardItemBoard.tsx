import { useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '@/components/Texto';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/colors';

interface Estimativa {
  estimatedLikePct: number;
  justification?: string | null;
}

export interface BoardItem {
  id: string;
  type: 'MOVIE' | 'SERIE' | 'BOOK' | 'MUSIC';
  title: string;
  coupleScore: number | null;
  userEstimate?: Estimativa | null;
  partnerEstimate?: Estimativa | null;
}

interface CardItemBoardProps {
  item: BoardItem;
  nomeParceiro?: string;
  onRemover: () => void;
}

const faixaPorTipo: Record<BoardItem['type'], { label: string; fundo: string; texto: string }> = {
  MOVIE: { label: 'Filme', fundo: '#FFCBD5', texto: '#A8324A' },
  SERIE: { label: 'Série', fundo: '#FFDCC8', texto: '#96481C' },
  BOOK: { label: 'Livro', fundo: '#E5DAF4', texto: '#5F4690' },
  MUSIC: { label: 'Música', fundo: '#DDE8C4', texto: '#48611A' },
};

const formatarPct = (estimativa?: Estimativa | null) =>
  estimativa ? `${estimativa.estimatedLikePct}%` : '—';

export default function CardItemBoard({
  item,
  nomeParceiro = 'Seu par',
  onRemover,
}: CardItemBoardProps) {
  const [expandido, setExpandido] = useState(false);
  const faixa = faixaPorTipo[item.type];
  const justificativa = item.userEstimate?.justification;
  const pctUsuario = formatarPct(item.userEstimate);
  const pctParceiro = formatarPct(item.partnerEstimate);

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => setExpandido((atual) => !atual)}
      disabled={!justificativa}
      activeOpacity={0.85}
    >
      <View style={styles.topo}>
        <View style={[styles.faixa, { backgroundColor: faixa.fundo }]}>
          <Text style={[styles.faixaTexto, { color: faixa.texto }]}>{faixa.label}</Text>
        </View>
        <TouchableOpacity
          style={styles.botaoRemover}
          onPress={onRemover}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`Remover ${item.title}`}
        >
          <Ionicons name="close" size={20} color="#6B5B55" />
        </TouchableOpacity>
      </View>

      <Text style={styles.titulo}>{item.title}</Text>

      <View style={styles.afinidades}>
        <View style={styles.afinidade} accessible accessibilityLabel={`Você: ${pctUsuario}`}>
          <Ionicons name="heart" size={20} color={colors.rosaProfundo} />
          <Text style={styles.afinidadeTexto}>{pctUsuario}</Text>
        </View>
        <View
          style={styles.afinidade}
          accessible
          accessibilityLabel={`${nomeParceiro}: ${pctParceiro}`}
        >
          <View style={styles.iconesParceiro}>
            <Ionicons name="checkmark-circle" size={18} color={colors.rosaProfundo} />
            <Ionicons name="heart" size={20} color={colors.rosaProfundo} />
          </View>
          <Text style={styles.afinidadeTexto}>{pctParceiro}</Text>
        </View>
      </View>

      <View style={styles.score}>
        <Text style={styles.scoreLabel}>Score do casal:</Text>
        <Ionicons name="heart-circle" size={20} color={colors.rosaProfundo} />
        <Text style={styles.scoreValor}>{item.coupleScore ?? '—'}</Text>
      </View>

      {expandido && justificativa && <Text style={styles.justificativa}>“{justificativa}”</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFAF1',
    borderRadius: 18,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#F3E4D3',
    elevation: 2,
    shadowColor: colors.cinzaEscuro,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  topo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  botaoRemover: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faixa: {
    flex: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  faixaTexto: {
    fontSize: 13,
    fontWeight: '700',
  },
  titulo: {
    marginTop: 14,
    marginBottom: 16,
    fontSize: 22,
    color: colors.preto,
    fontWeight: '700',
  },
  afinidades: {
    flexDirection: 'row',
    gap: 12,
  },
  afinidade: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    backgroundColor: '#FFE7E5',
  },
  iconesParceiro: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  afinidadeTexto: {
    fontSize: 14,
    fontWeight: '700',
    color: '#A8324A',
  },
  score: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
  },
  scoreLabel: {
    fontSize: 14,
    color: '#6B5B55',
  },
  scoreValor: {
    fontSize: 15,
    fontWeight: '700',
    color: '#A8324A',
  },
  justificativa: {
    marginTop: 12,
    fontSize: 13,
    fontStyle: 'italic',
    color: '#6B5B55',
  },
});
