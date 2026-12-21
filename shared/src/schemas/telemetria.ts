import { z } from 'zod';

/**
 * Registro diagnóstico de falha ao carregar dados de referência (spec ticket-creation,
 * design D8). Não carrega senha, token nem conteúdo de chamado — só o necessário para a
 * T.I. localizar a ocorrência pelo código que o usuário viu na tela.
 */

/** Sem 0/O e 1/I, para o código poder ser ditado por telefone sem ambiguidade. */
export const CODIGO_OCORRENCIA_ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODIGO_OCORRENCIA_TAMANHO = 6;

export const ConjuntoReferenciaEnum = z.enum(['sectors', 'problemTypes', 'niveisUrgencia']);
export const TipoFalhaEnum = z.enum(['rede', 'tempo_esgotado', 'http']);

export const falhaReferenciaSchema = z
  .object({
    codigo: z.string().regex(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/),
    conjunto: ConjuntoReferenciaEnum,
    falha: TipoFalhaEnum,
    status: z.number().int().min(100).max(599).nullable(),
    tentativas: z.number().int().min(0).max(50),
    duracaoMs: z.number().int().min(0).max(3_600_000),
    online: z.boolean(),
    /** Há quanto tempo a sessão local havia vencido; null se não havia sessão vencida. */
    sessaoVencidaHaMs: z.number().int().min(0).nullable(),
    /** Lido do token pelo cliente, sem verificação — o servidor marca se conseguiu confirmar. */
    userId: z.number().int().positive().nullable(),
    versao: z.string().min(1).max(40),
  })
  .strict();
