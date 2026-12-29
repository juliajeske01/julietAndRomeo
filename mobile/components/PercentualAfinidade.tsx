import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/Texto';
import FlorDecorativa from './FlorDecorativa';
import { colors } from '@/constants/colors';

interface PercentualAfinidadeProps {
  percentual: number;
  rotulo: string;
  cor?: string;
  tamanho?: 'pequeno' | 'medio' | 'grande';
}

export default function PercentualAfinidade({
  percentual,
  rotulo,
  cor = colors.rosaProfundo,
  tamanho = 'medio',
}: PercentualAfinidadeProps) {
  const tamanhos: Record<string, { fonte: number; rotuloFonte: number }> = {
    pequeno: { fonte: 20, rotuloFonte: 11 },
    medio: { fonte: 28, rotuloFonte: 14 },
    grande: { fonte: 40, rotuloFonte: 16 },
  };

  const { fonte, rotuloFonte } = tamanhos[tamanho];

  return (
    <View style={[styles.container, tamanho === 'grande' && styles.grande]}>
      <FlorDecorativa cor={cor} tamanho={12} />
      <View style={styles.textoContainer}>
        <Text style={[styles.percentual, { color: cor, fontSize: fonte }]}>
          {percentual}%
        </Text>
        <Text style={[styles.rotulo, { fontSize: rotuloFonte }]}>{rotulo}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.cinzaClaro,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  grande: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  textoContainer: {
    flex: 1,
  },
  percentual: {
    fontWeight: '800',
    color: colors.rosaProfundo,
  },
  rotulo: {
    fontSize: 12,
    color: colors.cinzaEscuro,
  },
});