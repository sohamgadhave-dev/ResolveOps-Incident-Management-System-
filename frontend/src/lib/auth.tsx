import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from './api';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}
const AuthContext = createContext<AuthContextValue | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  useEffect(() => {
    const expire = () => {
      client.clear();
      client.setQueryData(['me'], null);
    };
    window.addEventListener('resolveops:session-expired', expire);
    return () =>
      window.removeEventListener('resolveops:session-expired', expire);
  }, [client]);
  const current = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await api<User>('/auth/me');
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    retry: false,
    staleTime: 60000,
  });
  async function login(email: string, password: string) {
    const user = await api<User>('/auth/login', 'POST', { email, password });
    client.setQueryData(['me'], user);
  }
  async function logout() {
    await api('/auth/logout', 'POST', {});
    client.clear();
    client.setQueryData(['me'], null);
  }
  return (
    <AuthContext.Provider
      value={{
        user: current.data ?? null,
        loading: current.isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('Auth provider is required');
  return context;
}
