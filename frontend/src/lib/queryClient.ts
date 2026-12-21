import { QueryClient } from '@tanstack/react-query';

/**
 * Cliente único de consultas. Fica num módulo próprio para que o AuthContext possa
 * descartar o cache nas fronteiras de sessão (spec auth, "Dados em cache não atravessam
 * sessões"), sem depender da árvore de componentes.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      // Absorve a janela de subida de uma instância fria do Cloud Run: as tentativas
      // se espaçam (1s, 2s, 4s...) em vez de caírem quase juntas.
      retry: 3,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    },
    mutations: {
      // Escritas nunca são repetidas automaticamente — reenviar um POST de criação
      // de chamado produziria duplicata.
      retry: 0,
    },
  },
});
