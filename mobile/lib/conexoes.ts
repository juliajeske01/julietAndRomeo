import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';

export interface Conexoes {
  spotify: { available: boolean; connected: boolean };
  /** `importando`: o histórico completo está sendo lido (leva alguns minutos). */
  letterboxd: { username: string | null; importando: { filmes: number } | null };
}

export function useConexoes() {
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: ['conexoes', userId],
    queryFn: async () => (await api.get<Conexoes>('/links/status')).data,
    enabled: !!userId,
    // Enquanto o histórico completo é importado, acompanha o andamento.
    refetchInterval: (query) => (query.state.data?.letterboxd.importando ? 4000 : false),
  });
}
