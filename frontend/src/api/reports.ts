import { apiClient as api } from './client.js';

export interface ReportMetricsFilters {
  periodo: string;
  dataInicio?: string;
  dataFim?: string;
  unidadeId?: number | null;
  sectorId?: number | null;
  dimensao: string;
}

export interface ReportMetricsData {
  cards: {
    total: number;
    taxaFechamento: number;
    tmaHoras: number;
    satisfacaoMedia: number;
  };
  distribuicao: {
    label: string;
    count: number;
  }[];
}

/** Filtros de escopo, comuns às métricas e à causa-raiz. */
export type ReportScopeFilters = Omit<ReportMetricsFilters, 'dimensao'>;

const scopeParams = (filters: ReportScopeFilters): URLSearchParams => {
  const params = new URLSearchParams();
  params.append('periodo', filters.periodo);
  if (filters.dataInicio) params.append('dataInicio', filters.dataInicio);
  if (filters.dataFim) params.append('dataFim', filters.dataFim);
  if (filters.unidadeId) params.append('unidadeId', String(filters.unidadeId));
  if (filters.sectorId) params.append('sectorId', String(filters.sectorId));

  return params;
};

export const getReportMetrics = async (filters: ReportMetricsFilters): Promise<ReportMetricsData> => {
  const params = scopeParams(filters);
  params.append('dimensao', filters.dimensao);
  const response = await api.get(`/api/reports/metrics?${params.toString()}`);
  return response.data;
};

interface Ranking<T> {
  itens: T[];
  /** Total de itens, incluídos os que passaram do corte dos 10 primeiros. */
  totalItens: number;
}

export interface CausaRaizData {
  total: number;
  /** `unidade` só vem quando difere da Unidade do filtro. */
  locais: Ranking<{ nome: string; unidade: string | null; cadastrado: boolean; total: number }>;
  semLocal: number;
  matriz: {
    /** `soma`: a coluna "Outros tipos", que reúne os que passaram do corte. */
    tipos: { nome: string; sector: string | null; soma: boolean }[];
    /** Uma linha por item de `locais.itens`, na mesma ordem. */
    valores: number[][];
  };
  solicitantes: Ranking<{ id: number; nome: string; cargo: string | null; unidade: string | null; total: number }>;
  funcoes: Ranking<{ nome: string; pessoas: number; total: number }>;
  semFuncao: number;
}

export const getCausaRaiz = async (filters: ReportScopeFilters): Promise<CausaRaizData> => {
  const response = await api.get(`/api/reports/causa-raiz?${scopeParams(filters).toString()}`);
  return response.data;
};

// O servidor apura cards e lista a partir dos filtros; só o gráfico (renderização de DOM) vai pronto
export interface GeneratePdfParams extends ReportMetricsFilters {
  chartImage?: string;
}

export const generateReportPdf = async (params: GeneratePdfParams): Promise<Blob> => {
  const response = await api.post('/api/reports/pdf', params, {
    responseType: 'blob', // Expect PDF binary blob
  });
  return response.data;
};
