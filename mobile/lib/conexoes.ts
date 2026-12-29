import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';

export interface Conexoes {
  spotify: { available: boolean; connected: boolean };
  letterboxd: { username: string | null };
}

export function useConexoes() {
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: ['conexoes', userId],
    queryFn: async () => (await api.get<Conexoes>('/links/status')).data,
    enabled: !!userId,
  });
}
