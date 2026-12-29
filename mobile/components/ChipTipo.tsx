import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/Texto';
import FlorDecorativa from './FlorDecorativa';
import { colors, corPorTipo } from '@/constants/colors';

interface ChipTipoProps {
  tipo: 'MOVIE' | 'SERIE' | 'BOOK' | 'MUSIC';
  tamanho?: 'pequeno' | 'medio';
}

const labels: Record<string, string> = {
  MOVIE: 'Filme',
  SERIE: 'Série',
  BOOK: 'Livro',
  MUSIC: 'Música',
};

export default function ChipTipo({ tipo, tamanho = 'pequeno' }: ChipTipoProps) {
  const cor = corPorTipo[tipo] || colors.lilasSuave;
  const style = tamanho === 'pequeno' ? styles.chipPequeno : styles.chipMedio;

  return (
    <View style={[style, { backgroundColor: cor }]}>
      <FlorDecorativa cor={colors.amareloPastel} tamanho={8} />
      <Text style={styles.label}>{labels[tipo]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chipPequeno: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  chipMedio: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 24,
    gap: 8,
  },
  label: {
    color: colors.branco,
    fontSize: 11,
    fontWeight: '700',
  },
});