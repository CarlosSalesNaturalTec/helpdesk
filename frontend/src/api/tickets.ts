import { apiClient } from './client.js';
import type {
  TicketStatusInput,
  TicketStatusType,
  NivelUrgenciaType,
  HistoryTypeType,
  AssignTicketInput,
  SatisfactionInput,
} from '@helpdesk/shared';
import type { URGENCIA_A_CLASSIFICAR } from '@helpdesk/shared';

export interface Ticket {
  id: number;
  numero: string;
  titulo: string;
  /** Localidade do problema. Nulo nos chamados anteriores ao campo. */
  local?: string | null;
  descricao: string;
  tipoProblema: string;
  /** Nula enquanto "A classificar". */
  urgencia: string | null;
  /** Tipado pelo enum compartilhado para indexar `STATUS_LABELS`/`STATUS_BADGE_CLASSES`. */
  status: TicketStatusType;
  /**
   * Razão da Pendência corrente. Preenchida enquanto o chamado está pendente e zerada na
   * retomada; nula também nos chamados anteriores à coluna.
   */
  pendenciaMotivo?: string | null;
  solicitanteId: number;
  tecnicoId: number | null;
  unidadeId: number;
  sectorId?: number;
  problemTypeId?: number;
  criadoEm: string;
  atualizadoEm: string;
  solicitante: { id: number; nome: string; email: string };
  tecnico: { id: number; nome: string; email: string } | null;
  unidade: { id: number; nome: string };
  sector?: { id: number; nome: string };
  problemType?: { id: number; nome: string };
  // Campos de anexo (opcionais — null quando não há anexo)
  anexoUrl?: string | null;
  anexoNome?: string | null;
  anexoTipo?: string | null;
  anexoTamanho?: number | null;
}

export interface TicketHistory {
  id: number;
  ticketId: number;
  /**
   * Tipado pelo enum compartilhado, e não por `string`, para que a paridade entre o
   * `HistoryType` do Prisma e a apresentação da linha do tempo seja conferida pelo
   * compilador em vez de depender de revisão.
   */
  type: HistoryTypeType;
  content: any;
  authorId: number;
  criadoEm: string;
  author: { id: number; nome: string; role: string };
}

export interface TicketListResponse {
  data: Ticket[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateTicketInput {
  /** O título não é enviado: o servidor o deriva do Tipo de Problema e do local. */
  local: string;
  descricao: string;
  sectorId: number;
  problemTypeId: number;
  /** Ausente = "A classificar". O Solicitante nunca envia (MEL-01). */
  urgencia?: string;
  anexo?: File | null;
}

/**
 * Cria um chamado via multipart/form-data.
 * Inclui arquivo opcional no campo "anexo".
 */
export const createTicket = async (data: CreateTicketInput) => {
  const formData = new FormData();
  formData.append('local', data.local);
  formData.append('descricao', data.descricao);
  formData.append('sectorId', String(data.sectorId));
  formData.append('problemTypeId', String(data.problemTypeId));
  if (data.urgencia) {
    formData.append('urgencia', data.urgencia);
  }
  if (data.anexo) {
    formData.append('anexo', data.anexo);
  }

  const response = await apiClient.post<{
    id: number;
    numero: string;
    status: string;
    criadoEm: string;
    message: string;
  }>('/api/tickets', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export interface TicketListParams {
  search?: string;
  status?: TicketStatusType[];
  urgencia?: NivelUrgenciaType | typeof URGENCIA_A_CLASSIFICAR;
  /** "Meus Chamados": só os chamados abertos pelo próprio usuário. */
  meus?: boolean;
  unidadeId?: number;
  sectorId?: number;
  problemTypeId?: number;
  page?: number;
  limit?: number;
}

export const getTickets = async (params?: TicketListParams) => {
  // status viaja como lista separada por vírgula — o formato aceito por ticketQuerySchema
  const { status, ...rest } = params ?? {};
  const response = await apiClient.get<TicketListResponse>('/api/tickets', {
    params: { ...rest, status: status?.length ? status.join(',') : undefined },
  });
  return response.data;
};

export const getTicket = async (id: number) => {
  const response = await apiClient.get<Ticket>(`/api/tickets/${id}`);
  return response.data;
};

export const getTicketHistory = async (id: number) => {
  const response = await apiClient.get<TicketHistory[]>(`/api/tickets/${id}/history`);
  return response.data;
};

export const assignTicket = async (id: number) => {
  const response = await apiClient.patch<{
    id: number;
    status: string;
    message: string;
  }>(`/api/tickets/${id}/assign`);
  return response.data;
};

export interface ReassignCandidate {
  id: number;
  nome: string;
  role: string;
}

/**
 * Destinatários elegíveis para reatribuir este chamado: Técnicos e Gestores
 * ativos da mesma Unidade e do mesmo Tipo de Ocorrência. O escopo é resolvido no
 * servidor, a partir do chamado — não se filtra a listagem de usuários aqui.
 */
export const getReassignCandidates = async (id: number) => {
  const response = await apiClient.get<ReassignCandidate[]>(`/api/tickets/${id}/reassign-candidates`);
  return response.data;
};

export const reassignTicket = async (id: number, data: AssignTicketInput) => {
  const response = await apiClient.patch<{
    id: number;
    status: string;
    message: string;
  }>(`/api/tickets/${id}/reassign`, data);
  return response.data;
};

export const updateTicketStatus = async (id: number, data: TicketStatusInput) => {
  const response = await apiClient.patch<{
    id: number;
    status: string;
    message: string;
  }>(`/api/tickets/${id}/status`, data);
  return response.data;
};

export const closeTicket = async (id: number, data: SatisfactionInput) => {
  const response = await apiClient.patch<{
    id: number;
    status: string;
    message: string;
  }>(`/api/tickets/${id}/close`, data);
  return response.data;
};

export const adminCloseTicket = async (id: number, data: { motivo?: string }) => {
  const response = await apiClient.patch<{
    id: number;
    status: string;
    message: string;
  }>(`/api/tickets/${id}/admin-close`, data);
  return response.data;
};

export const reopenTicket = async (id: number, data: { motivo: string }) => {
  const response = await apiClient.patch<{
    id: number;
    status: string;
    message: string;
  }>(`/api/tickets/${id}/reopen`, data);
  return response.data;
};

export const getTiposProblema = async () => {
  const response = await apiClient.get<{ label: string; value: string }[]>('/api/tickets/tipos-problema');
  return response.data;
};

/**
 * Localidades já usadas em chamados do escopo do usuário, para as sugestões do
 * campo "Onde está o problema?". Escopo resolvido no servidor.
 *
 * `unidadeId` serve à correção do local na tela de detalhes, onde as sugestões
 * que importam são as da Unidade **do chamado**: para um Admin corrigindo um
 * chamado de outra Unidade, não são as dele. O servidor só honra o parâmetro
 * para o Admin; para os demais papéis a Unidade do chamado já é a sua.
 */
export const getLocais = async (unidadeId?: number) => {
  const response = await apiClient.get<string[]>('/api/tickets/locais', {
    params: unidadeId ? { unidadeId } : undefined,
  });
  return response.data;
};

/**
 * Razões de pendência já registradas, para as sugestões do campo "Razão da Pendência".
 * O escopo é por Tipo de Ocorrência e vem do papel do usuário; só o Admin pode estreitar
 * com `sectorId`.
 */
export const getRazoesPendencia = async (sectorId?: number) => {
  const response = await apiClient.get<string[]>('/api/tickets/razoes-pendencia', {
    params: sectorId ? { sectorId } : undefined,
  });
  return response.data;
};

/**
 * Corrige a localidade de um chamado já aberto. O servidor normaliza o valor
 * pela Unidade do chamado e recompõe o título derivado.
 */
export const updateTicketLocal = async (id: number, local: string) => {
  const response = await apiClient.patch<{
    id: number;
    numero: string;
    local: string | null;
    titulo: string;
    message: string;
  }>(`/api/tickets/${id}/local`, { local });
  return response.data;
};

/** Classificação da urgência pela equipe (MEL-01). */
export const classificarUrgencia = async (id: number, urgencia: NivelUrgenciaType) => {
  const response = await apiClient.patch<{
    id: number;
    numero: string;
    urgencia: NivelUrgenciaType;
    message: string;
  }>(`/api/tickets/${id}/urgencia`, { urgencia });
  return response.data;
};

export const getNiveisUrgencia = async () => {
  const response = await apiClient.get<{ label: string; value: string }[]>('/api/tickets/niveis-urgencia');
  return response.data;
};

/**
 * Substitui o anexo de um chamado (PATCH /api/tickets/:id/anexo).
 * Apenas o solicitante pode realizar esta ação.
 */
export const replaceAttachment = async (ticketId: number, file: File) => {
  const formData = new FormData();
  formData.append('anexo', file);
  const response = await apiClient.patch<{
    id: number;
    anexoUrl: string;
    anexoNome: string;
    anexoTipo: string;
    anexoTamanho: number;
    message: string;
  }>(`/api/tickets/${ticketId}/anexo`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

/**
 * Remove o anexo de um chamado (DELETE /api/tickets/:id/anexo).
 * Apenas o solicitante pode realizar esta ação.
 */
export const removeAttachment = async (ticketId: number) => {
  const response = await apiClient.delete<{ message: string }>(`/api/tickets/${ticketId}/anexo`);
  return response.data;
};
