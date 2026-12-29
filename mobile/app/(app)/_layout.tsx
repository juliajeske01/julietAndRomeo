import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Text } from '@/components/Texto';
import { Redirect, Tabs, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { estiloFonte } from '@/constants/fonts';
import { colors } from '@/constants/colors';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';

export default function AppLayout() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const token = useAuthStore((state) => state.token);
  const userId = useAuthStore((state) => state.user?.id);
  const quizOferecido = useRef(false);
  const [authReady, setAuthReady] = useState(useAuthStore.persist.hasHydrated());

  useEffect(() => {
    if (useAuthStore.persist.hasHydrated()) {
      setAuthReady(true);
      return;
    }

    return useAuthStore.persist.onFinishHydration(() => setAuthReady(true));
  }, []);

  const { data: personality } = useQuery({
    queryKey: ['personality', userId],
    queryFn: async () => {
      const response = await api.get<{
        personality: { scores: { generos?: object } } | null;
      }>('/personality/me');
      return response.data.personality;
    },
    enabled: authReady && !!token && !!userId,
  });

  // Abre o quiz logo após entrar, uma vez por sessão, para quem ainda não respondeu
  // ou respondeu antes de existirem as perguntas de gênero.
  useEffect(() => {
    if (personality === undefined || personality?.scores.generos || quizOferecido.current) return;
    quizOferecido.current = true;
    router.navigate('/(app)/personality');
  }, [personality, router]);

  if (!authReady) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.rosaProfundo} />
        <Text style={styles.loadingText}>Restaurando sua sessão...</Text>
      </View>
    );
  }

  if (!token) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.rosaProfundo,
        tabBarInactiveTintColor: colors.cinzaMedio,
        tabBarStyle: {
          backgroundColor: colors.branco,
          borderTopColor: colors.cinzaClaro,
          borderTopWidth: 1,
          height: 58 + insets.bottom,
          paddingTop: 4,
          paddingBottom: Math.max(insets.bottom, 4),
        },
        tabBarLabelStyle: {
          fontSize: 10,
          lineHeight: 12,
          marginTop: 2,
          ...estiloFonte({ fontWeight: '600' }),
        },
        tabBarItemStyle: { minWidth: 0, flex: 1 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Salvos',
          tabBarIcon: ({ size, focused }) => (
            <Ionicons name={focused ? 'bookmark' : 'bookmark-outline'} color={focused ? colors.rosaProfundo : colors.cinzaMedio} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="recommend"
        options={{
          title: 'Recomendar',
          tabBarIcon: ({ size, focused }) => (
            <Ionicons name={focused ? 'sparkles' : 'sparkles-outline'} color={focused ? colors.rosaProfundo : colors.cinzaMedio} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="couple"
        options={{
          title: 'Casal',
          tabBarIcon: ({ size, focused }) => (
            <Ionicons name={focused ? 'heart' : 'heart-outline'} color={focused ? colors.rosaProfundo : colors.cinzaMedio} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="links"
        options={{
          title: 'Conexões',
          tabBarIcon: ({ size, focused }) => (
            <Ionicons name={focused ? 'link' : 'link-outline'} color={focused ? colors.rosaProfundo : colors.cinzaMedio} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ size, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} color={focused ? colors.rosaProfundo : colors.cinzaMedio} size={size} />
          ),
        }}
      />
      {/* Manter depois de "index": voltar em uma aba leva à primeira tela declarada. */}
      <Tabs.Screen name="board" options={{ href: null }} />
      <Tabs.Screen name="personality" options={{ href: null }} />
    </Tabs>
  );
}

const styles = {
  loading: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 12,
    backgroundColor: colors.creme,
  },
  loadingText: { color: colors.cinzaEscuro, fontSize: 15 },
};