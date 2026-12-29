import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import * as SecureStore from 'expo-secure-store';

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
}

export interface CoupleMember {
  id: string;
  userId: string;
  coupleId: string;
  joinedAt: string;
  user: User;
}

export interface Couple {
  id: string;
  code: string;
  members: CoupleMember[];
  compatibility?: {
    score: number;
    factors: any;
    updatedAt: string;
  } | null;
  createdAt: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  couple: Couple | null;
  isPaired: boolean;
  setSession: (token: string, user: User) => void;
  setUser: (user: User) => void;
  setCouple: (couple: Couple) => void;
  logout: () => void;
  clearCouple: () => void;
}

const secureStore = {
  getItem: (name: string) => SecureStore.getItemAsync(name),
  setItem: (name: string, value: string) => SecureStore.setItemAsync(name, value),
  removeItem: (name: string) => SecureStore.deleteItemAsync(name),
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      couple: null,
      isPaired: false,
      setSession: (token, user) => {
        set({ token, user, isPaired: false });
      },
      setUser: (user) => set({ user }),
      setCouple: (couple) => {
        set({ couple, isPaired: true });
      },
      clearCouple: () => {
        set({ couple: null, isPaired: false });
      },
      logout: () => {
        set({ user: null, token: null, couple: null, isPaired: false });
      },
    }),
    {
      name: 'romeujulieta-auth',
      storage: createJSONStorage(() => secureStore),
      partialize: (state) => ({
        token: state.token,
        user: state.user
          ? { id: state.user.id, email: state.user.email, name: state.user.name }
          : null,
        couple: state.couple
          ? {
              ...state.couple,
              members: state.couple.members.map((member) => ({
                ...member,
                user: {
                  id: member.user.id,
                  email: member.user.email,
                  name: member.user.name,
                },
              })),
            }
          : null,
      }),
    }
  )
);