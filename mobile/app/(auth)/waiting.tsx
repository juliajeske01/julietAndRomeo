import { useEffect } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { Text } from '@/components/Texto';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@/lib/store';
import { colors } from '@/constants/colors';

export default function WaitingScreen() {
  const router = useRouter();
  const { couple, isPaired } = useAuthStore();

  const pulse = new Animated.Value(1);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.15, duration: 800, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    ).start();

    if (isPaired && couple) {
      router.replace('/(app)');
    }
  }, [pulse, router, isPaired, couple]);

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.coracao, { transform: [{ scale: pulse }] }]}>
        <Text style={styles.coracaoTexto}>💖</Text>
      </Animated.View>

      <View style={styles.conteudo}>
        <Text style={styles.titulo}>
          Aguardando seu amor...
        </Text>
        <Text style={styles.descricao}>
          Assim que ele(a) criar a conta e aceitar o convite, vocês estarão conectados no Romeu &amp; Julieta.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.creme,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  coracao: {
    marginBottom: 32,
  },
  coracaoTexto: {
    fontSize: 72,
  },
  conteudo: {
    alignItems: 'center',
    gap: 12,
  },
  titulo: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.rosaProfundo,
    textAlign: 'center',
  },
  descricao: {
    fontSize: 15,
    color: colors.cinzaEscuro,
    textAlign: 'center',
    lineHeight: 22,
  },
});