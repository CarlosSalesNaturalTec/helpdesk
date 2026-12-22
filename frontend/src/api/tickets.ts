import { apiClient } from './client.js';
import type {
  TicketStatusInput,
  TicketStatusType,
  NivelUrgenciaType,
  HistoryTypeType,
  AssignTicketInput,
  SatisfactionInput,
  UpdateTicketLocalInput,
  TransferTicketInput,
} from '@helpdesk/shared';
import type { URGENCIA_A_CLASSIFICAR, AnexoOrigem } from '@helpdesk/shared';
import { dividirEmLotes } from '@helpdesk/shared';

/** Um arquivo anexado ao chamado (E2). */
export interface Anexo {
  id: number;
  origem: AnexoOrigem;
  url: string;
  nome: string;
  tipo: string;
  tamanho: number;
  criadoEm: string;
  enviadoPor: { id: number; nome: string };
}

export interface Ticket {
  id: number;
  numero: string;
  titulo: string;
  /** Localidade do problema. Nulo nos chamados anteriores ao campo. */
  local?: string | null;
  /** Vínculo com o cadastro de Locais; nulo quando informado como "Outro". */
  localId?: number | null;
  /** Unidade onde fica o local, quando difere da do chamado (transferência); nula = a mesma. */
  localUnidadeId?: number | null;
  /** Só no detalhe. */
  localUnidade?: { id: number; nome: string } | null;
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
  /** Hora real do fim do serviço, informada ao resolver; nula até a resolução e após reabrir. */
  resolvidoEm?: string | null;
  solicitanteId: number;
  tecnicoId: number | null;
  unidadeId: number;
  sectorId?: number;
  problemTypeId?: number;
  criadoEm: string;
  atualizadoEm: string;
  solicitante: { id: number; nome: string; email: string; /** Só no detalhe. */ cargo?: string | null };
  tecnico: { id: number; nome: string; email: string } | null;
  unidade: { id: number; nome: string };
  sector?: { id: number; nome: string };
  problemType?: { id: number; nome: string };
  /** Só no detalhe: anexos de abertura e de conclusão, em ordem de envio. */
  anexos?: Anexo[];
  /** Só na listagem: quantidade de anexos, somadas as origens. */
  anexosCount?: number;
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
  /** Um dos dois: local do cadastro ou a descrição de um "Outro". */
  localId?: number;
  local?: string;
  descricao: string;
  sectorId: number;
  problemTypeId: number;
  /** Ausente = "A classificar". O Solicitante nunca envia (MEL-01). */
  urgencia?: string;
  /** Até 10 arquivos (ANEXO_MAX_POR_ENVIO). */
  anexos?: File[];
}

export interface CreateTicketResult {
  id: number;
  numero: string;
  status: string;
  criadoEm: string;
  message: string;
  /** Arquivos que não subiram nos lotes seguintes ao primeiro: o chamado existe sem eles. */
  anexosNaoEnviados: File[];
}

function formDataDeArquivos(arquivos: File[], extras: Record<string, string> = {}) {
  const formData = new FormData();
  for (const [k, v] of Object.entries(extras)) formData.append(k, v);
  for (const a of arquivos) formData.append('anexos', a);
  return formData;
}

/**
 * Cria um chamado via multipart/form-data.
 *
 * O Cloud Run recusa requisições acima de 32 MiB, e 10 arquivos de 5 MB passam disso: os arquivos
 * são divididos em lotes (design da E2, D9). O primeiro lote acompanha a criação, que é atômica;
 * os demais são acrescentados como anexos de abertura. Uma falha nesses lotes não desfaz o
 * chamado — os arquivos que não subiram voltam em `anexosNaoEnviados`.
 */
export const createTicket = async (data: CreateTicketInput): Promise<CreateTicketResult> => {
  const [primeiro = [], ...restantes] = dividirEmLotes(data.anexos ?? []);
  const campos: Record<string, string> = {
    ...(data.localId ? { localId: String(data.localId) } : { local: data.local ?? '' }),
    descricao: data.descricao,
    sectorId: String(data.sectorId),
    problemTypeId: String(data.problemTypeId),
  };
  if (data.urgencia) campos.urgencia = data.urgencia;

  const response = await apiClient.post<Omit<CreateTicketResult, 'anexosNaoEnviados'>>(
    '/api/tickets',
    formDataDeArquivos(primeiro, campos),
    { headers: { 'Content-Type': 'multipart/form-data' } },
  );

  const anexosNaoEnviados: File[] = [];
  for (const lote of restantes) {
    try {
      await apiClient.post(`/api/tickets/${response.data.id}/anexos`, formDataDeArquivos(lote, { origem: 'ABERTURA' }), {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    } catch {
      anexosNaoEnviados.push(...lote);
    }
  }
  return { ...response.data, anexosNaoEnviados };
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

export interface TransferenciaResultado {
  id: number;
  numero: string;
  status: string;
  /** Falso quando quem transferiu deixou de ver o chamado. */
  visivel: boolean;
  message: string;
}

/** Transfere o chamado para a fila de outro Tipo de Ocorrência e/ou outra Unidade (MEL-04). */
export const transferirChamado = async (id: number, data: TransferTicketInput) =>
  (await apiClient.patch<TransferenciaResultado>(`/api/tickets/${id}/transfer`, data)).data;

/** Combinações de Unidade e Tipo de Ocorrência que têm Técnico ou Gestor ativo. */
export const getTransferDestinos = async (id: number) =>
  (await apiClient.get<Array<{ unidadeId: number; sectorId: number }>>(`/api/tickets/${id}/transfer-destinos`)).data;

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
 * Corrige a localidade de um chamado já aberto. O servidor resolve o valor no cadastro da
 * Unidade do chamado e recompõe o título derivado.
 */
export const updateTicketLocal = async (id: number, local: UpdateTicketLocalInput) => {
  const response = await apiClient.patch<{
    id: number;
    numero: string;
    local: string | null;
    titulo: string;
    message: string;
  }>(`/api/tickets/${id}/local`, local);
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
 * Acrescenta anexos a um chamado (POST /api/tickets/:id/anexos), em lotes.
 * Para no primeiro lote que falhar e propaga o erro: os lotes anteriores ficam gravados
 * (na comprovação, a resolução só é pedida se todos subirem — design D5/D9).
 */
export const adicionarAnexos = async (ticketId: number, origem: AnexoOrigem, arquivos: File[]) => {
  const anexos: Anexo[] = [];
  for (const lote of dividirEmLotes(arquivos)) {
    const response = await apiClient.post<{ anexos: Anexo[]; message: string }>(
      `/api/tickets/${ticketId}/anexos`,
      formDataDeArquivos(lote, { origem }),
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    anexos.push(...response.data.anexos);
  }
  return anexos;
};

/** Remove um anexo enviado pelo próprio usuário (DELETE /api/tickets/:id/anexos/:anexoId). */
export const removerAnexo = async (ticketId: number, anexoId: number) => {
  const response = await apiClient.delete<{ message: string }>(`/api/tickets/${ticketId}/anexos/${anexoId}`);
  return response.data;
};
