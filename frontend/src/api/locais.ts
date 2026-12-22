import { apiClient } from './client.js';
import type { CriarLocalInput, EditarLocalInput } from '@helpdesk/shared';

/** Um local do cadastro (MEL-08). */
export interface Local {
  id: number;
  nome: string;
  ativo: boolean;
  unidadeId: number;
}

/** Texto informado como "Outro" em chamados, ainda sem vínculo com o cadastro. */
export interface LocalOutro {
  texto: string;
  chamados: number;
  /** O cadastro já tem este nome: reativar/vincular, em vez de incluir. */
  localExistente: { id: number; ativo: boolean } | null;
}

/** Locais ativos da Unidade. `unidadeId` só é honrado para o Admin. */
export const getLocais = async (unidadeId?: number) => {
  const response = await apiClient.get<Local[]>('/api/locais', { params: { unidadeId } });
  return response.data;
};

/** Cadastro completo, com os inativos (gestão). */
export const getLocaisGestao = async (unidadeId?: number) => {
  const response = await apiClient.get<Local[]>('/api/locais', { params: { unidadeId, inativos: true } });
  return response.data;
};

export const getLocaisOutros = async (unidadeId?: number) => {
  const response = await apiClient.get<LocalOutro[]>('/api/locais/outros', { params: { unidadeId } });
  return response.data;
};

type LocalGravado = Local & { chamadosVinculados: number };

export const criarLocal = async (data: CriarLocalInput) =>
  (await apiClient.post<LocalGravado>('/api/locais', data)).data;

export const editarLocal = async (id: number, data: EditarLocalInput) =>
  (await apiClient.put<LocalGravado>(`/api/locais/${id}`, data)).data;
