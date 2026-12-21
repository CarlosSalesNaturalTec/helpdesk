import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiClient } from '../api/client.js';
import { queryClient } from '../lib/queryClient.js';
import { isTokenExpired } from '../lib/session.js';
import type { LoginInput } from '@helpdesk/shared';

export interface User {
  id: number;
  nome: string;
  email: string;
  role: 'SOLICITANTE' | 'TECNICO' | 'GESTOR' | 'DIRETOR' | 'ADMIN';
  unidadeId: number;
  unidadeNome?: string;
  sectorId?: number;
  sectorNome?: string;
  passwordResetRequired: boolean;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (credentials: LoginInput) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  /** Troca o token da sessão corrente (ex.: depois da troca de senha) e recarrega o usuário. */
  replaceSession: (token: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    // Sessão vencida: vai direto ao Login, sem consultar a API (spec auth, "Sessão vencida
    // detectada ao abrir ou retomar a aplicação").
    if (isTokenExpired(token)) {
      localStorage.removeItem('token');
      queryClient.clear();
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const response = await apiClient.get<{ user: User }>('/api/auth/me');
      setUser(response.data.user);
    } catch (error) {
      console.error('Erro ao recuperar sessão:', error);
      localStorage.removeItem('token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (credentials: LoginInput) => {
    setLoading(true);
    try {
      const response = await apiClient.post<{ token: string; user: User }>('/api/auth/login', credentials);
      // Nenhum dado ou estado de erro de uma sessão anterior chega à nova.
      queryClient.clear();
      localStorage.setItem('token', response.data.token);
      setUser(response.data.user);
    } catch (error) {
      setUser(null);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    queryClient.clear();
    setUser(null);
  };

  const replaceSession = async (token: string) => {
    queryClient.clear();
    localStorage.setItem('token', token);
    await refreshUser();
  };

  useEffect(() => {
    refreshUser();
  }, []);

  // Ao voltar a uma aba oculta com a sessão vencida, encerra antes que alguma tela dispare
  // consultas fadadas ao 401. O ProtectedRoute guarda o destino para depois do login.
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const token = localStorage.getItem('token');
      if (token && isTokenExpired(token)) logout();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => logout();
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser, replaceSession }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
};
