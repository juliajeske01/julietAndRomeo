import { Pressable, StyleSheet, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Text } from '@/components/Texto';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '@/constants/colors';

interface BotaoRomanticoProps {
  titulo: string;
  onPress: () => void;
  varianto?: 'primario' | 'secundario' | 'terciario';
  desabilitado?: boolean;
  estilo?: StyleProp<ViewStyle>;
  estiloBotao?: StyleProp<ViewStyle>;
  estiloTitulo?: StyleProp<TextStyle>;
}

export default function BotaoRomantico({
  titulo,
  onPress,
  varianto = 'primario',
  desabilitado = false,
  estilo,
  estiloBotao,
  estiloTitulo,
}: BotaoRomanticoProps) {
  const cores: [string, string] = varianto === 'primario'
    ? ['#FFB7C5', '#E96479']
    : varianto === 'secundario'
    ? ['#FDF5E6', '#C3B1E1']
    : ['#FF9F6B', '#FFB7C5'];

  const corTexto = varianto === 'primario' ? colors.branco : colors.rosaProfundo;

  return (
    <Pressable
      style={estiloBotao}
      onPress={() => !desabilitado && onPress()}
      disabled={desabilitado}
    >
      <LinearGradient
        colors={cores}
        style={[
          styles.container,
          desabilitado && { opacity: 0.6 },
          estilo,
        ]}
      >
        <Text style={[styles.titulo, { color: corTexto }, estiloTitulo]}>
          {titulo}
        </Text>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 28,
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: colors.rosaProfundo,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    marginHorizontal: 16,
  },
  titulo: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});