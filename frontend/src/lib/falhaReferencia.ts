import { useEffect, useRef, useState } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import {
  CODIGO_OCORRENCIA_ALFABETO,
  CODIGO_OCORRENCIA_TAMANHO,
  type ConjuntoReferencia,
  type FalhaReferenciaInput,
} from '@helpdesk/shared';
import { API_URL, APP_VERSION } from '../config.js';
import { getTokenExpiry, getTokenUserId } from './session.js';

/**
 * Registro diagnóstico de falha ao carregar dados de referência (spec ticket-creation,
 * design D8). O código exibido ao usuário é o mesmo gravado no log do servidor, para a
 * T.I. localizar a ocorrência.
 */

export function gerarCodigoOcorrencia(): string {
  const bytes = new Uint8Array(CODIGO_OCORRENCIA_TAMANHO);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODIGO_OCORRENCIA_ALFABETO[b % CODIGO_OCORRENCIA_ALFABETO.length]).join('');
}

export function classificarFalha(error: unknown): Pick<FalhaReferenciaInput, 'falha' | 'status'> {
  if (isAxiosError(error)) {
    if (error.response) return { falha: 'http', status: error.response.status };
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return { falha: 'tempo_esgotado', status: null };
  }
  return { falha: 'rede', status: null };
}

/** Dispara e esquece: o envio nunca afeta a tela, e não passa pelos interceptadores de sessão. */
export function enviarRegistroFalha(registro: FalhaReferenciaInput): void {
  const token = localStorage.getItem('token');
  try {
    fetch(`${API_URL}/api/telemetria/falha-referencia`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(registro),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    /* nada a fazer */
  }
}

function dadosDaSessao(agora: number): Pick<FalhaReferenciaInput, 'sessaoVencidaHaMs' | 'userId'> {
  const token = localStorage.getItem('token');
  if (!token) return { sessaoVencidaHaMs: null, userId: null };
  const exp = getTokenExpiry(token);
  return {
    sessaoVencidaHaMs: exp !== null && exp <= agora ? Math.round(agora - exp) : null,
    userId: getTokenUserId(token),
  };
}

/**
 * Observa uma consulta de referência e, a cada falha exibida, gera um código novo e envia o
 * registro. Devolve o código da falha atual (ou null enquanto não houver falha).
 */
export function useCodigoFalhaReferencia(conjunto: ConjuntoReferencia, query: UseQueryResult<unknown>): string | null {
  const [codigo, setCodigo] = useState<string | null>(null);
  const inicioRef = useRef<number | null>(null);
  const ultimaFalhaRef = useRef<number>(0);

  // Início da rodada de tentativas: a primeira busca, ou um "Tentar novamente" depois da falha.
  useEffect(() => {
    if (query.fetchStatus === 'fetching' && inicioRef.current === null) inicioRef.current = Date.now();
  }, [query.fetchStatus]);

  useEffect(() => {
    if (query.isSuccess) {
      inicioRef.current = null;
      setCodigo(null);
      return;
    }
    if (!query.isError || query.errorUpdatedAt === ultimaFalhaRef.current) return;
    ultimaFalhaRef.current = query.errorUpdatedAt;

    const agora = Date.now();
    const novo = gerarCodigoOcorrencia();
    setCodigo(novo);
    enviarRegistroFalha({
      codigo: novo,
      conjunto,
      ...classificarFalha(query.error),
      tentativas: Math.min(query.failureCount, 50),
      duracaoMs: Math.min(Math.max(0, agora - (inicioRef.current ?? agora)), 3_600_000),
      online: navigator.onLine,
      ...dadosDaSessao(agora),
      versao: APP_VERSION.slice(0, 40),
    });
    inicioRef.current = null;
  }, [conjunto, query.isSuccess, query.isError, query.errorUpdatedAt, query.error, query.failureCount]);

  return codigo;
}
