import { View, StyleSheet } from 'react-native';
import FlorDecorativa from './FlorDecorativa';
import { colors } from '@/constants/colors';

interface CardFloridoProps {
  children: React.ReactNode;
  estilo?: object;
  corFundo?: string;
  mostrarFlor?: boolean;
}

export default function CardFlorido({
  children,
  estilo,
  corFundo = colors.creme,
  mostrarFlor = true,
}: CardFloridoProps) {
  return (
    <View style={[styles.container, estilo, { backgroundColor: corFundo }]}>
      {mostrarFlor && (
        <View style={styles.florContainer}>
          <FlorDecorativa cor={colors.rosaProfundo} tamanho={20} />
        </View>
      )}
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 22,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
    elevation: 3,
    shadowColor: colors.rosaProfundo,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.cinzaClaro,
  },
  florContainer: {
    position: 'absolute',
    top: -10,
    right: -10,
  },
  content: {
    paddingTop: 10,
  },
});