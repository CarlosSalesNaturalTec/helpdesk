import { QueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

/** Máximo de repetições de uma leitura que falhou por rede ou por erro do servidor. */
export const MAX_READ_RETRIES = 6;

/**
 * Repete só o que pode dar certo na próxima tentativa (spec core-ui, "Política de
 * repetição das requisições de leitura"). Uma resposta 4xx é uma recusa do servidor —
 * sessão vencida, falta de permissão, recurso inexistente — e repeti-la só adia a
 * mensagem certa. Falha de rede e 5xx são transitórias.
 */
export function shouldRetryRead(failureCount: number, error: unknown): boolean {
  if (isAxiosError(error)) {
    const status = error.response?.status;
    if (status !== undefined && status >= 400 && status < 500) return false;
  }
  return failureCount < MAX_READ_RETRIES;
}

/** 1, 2, 4, 8, 8, 8 s: cerca de 30 s no total, cobrindo a subida de uma instância fria. */
export function readRetryDelay(attemptIndex: number): number {
  return Math.min(1000 * 2 ** attemptIndex, 8000);
}

/**
 * Cliente único de consultas. Fica num módulo próprio para que o AuthContext possa
 * descartar o cache nas fronteiras de sessão (spec auth, "Dados em cache não atravessam
 * sessões"), sem depender da árvore de componentes.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Continua desligado: refazer a tela inteira a cada foco é ruído. A retomada da
      // aba refaz apenas as consultas que estão em erro (listeners abaixo).
      refetchOnWindowFocus: false,
      retry: shouldRetryRead,
      retryDelay: readRetryDelay,
    },
    mutations: {
      // Escritas nunca são repetidas automaticamente — reenviar um POST de criação
      // de chamado produziria duplicata.
      retry: 0,
    },
  },
});

/** Refaz as consultas montadas que terminaram em erro — as que já deram certo ficam como estão. */
export function refetchFailedQueries(): void {
  void queryClient.refetchQueries({
    type: 'active',
    predicate: (query) => query.state.status === 'error',
  });
}

if (typeof window !== 'undefined') {
  // Quando a rede volta ou a aba volta a ficar visível, uma lista que esgotou as
  // tentativas se recupera sozinha, sem o usuário precisar clicar em "Tentar novamente".
  window.addEventListener('online', refetchFailedQueries);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refetchFailedQueries();
  });
}
