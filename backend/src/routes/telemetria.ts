import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { falhaReferenciaSchema } from '@helpdesk/shared';
import { verifyToken } from '../lib/jwt.js';

/**
 * Registro diagnóstico de falhas de carregamento exibidas ao usuário (design D8).
 *
 * Sem autenticação: a falha pode decorrer justamente da sessão. Por isso o endpoint só
 * escreve no log (nada em banco), aceita um corpo pequeno e de schema estrito, e limita a
 * frequência por IP.
 */

export const TELEMETRIA_BODY_LIMIT = 2048;
export const TELEMETRIA_JANELA_MS = 10 * 60 * 1000;
export const TELEMETRIA_MAX_POR_JANELA = 20;
const MAX_IPS_RASTREADOS = 10_000;

const porIp = new Map<string, { inicio: number; total: number }>();

/** Conta um registro do IP e diz se ele ainda cabe na janela. */
export function aceitaRegistro(ip: string, agora: number = Date.now()): boolean {
  const atual = porIp.get(ip);
  if (!atual || agora - atual.inicio >= TELEMETRIA_JANELA_MS) {
    if (!atual && porIp.size >= MAX_IPS_RASTREADOS) {
      // Descarta as janelas vencidas; se nada venceu, recomeça do zero em vez de crescer.
      for (const [chave, v] of porIp) if (agora - v.inicio >= TELEMETRIA_JANELA_MS) porIp.delete(chave);
      if (porIp.size >= MAX_IPS_RASTREADOS) porIp.clear();
    }
    porIp.set(ip, { inicio: agora, total: 1 });
    return true;
  }
  atual.total += 1;
  return atual.total <= TELEMETRIA_MAX_POR_JANELA;
}

export function resetTelemetriaForTests(): void {
  porIp.clear();
}

/** No Cloud Run o IP de origem vem no primeiro item de `x-forwarded-for`. */
function ipDeOrigem(request: FastifyRequest): string {
  const xff = request.headers['x-forwarded-for'];
  const primeiro = (Array.isArray(xff) ? xff[0] : xff)?.split(',')[0]?.trim();
  return primeiro || request.ip;
}

export async function telemetriaRoutes(fastify: FastifyInstance) {
  fastify.post(
    '/api/telemetria/falha-referencia',
    { bodyLimit: TELEMETRIA_BODY_LIMIT },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (!aceitaRegistro(ipDeOrigem(request))) {
        return reply.status(429).send({ error: 'Muitos registros. Tente mais tarde.' });
      }

      const parsed = falhaReferenciaSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Registro inválido' });
      }

      // Um Bearer válido confirma quem é o usuário; sem ele (ou vencido), fica o id
      // informado pelo cliente, marcado como não verificado.
      let userId = parsed.data.userId;
      let userIdVerificado = false;
      const auth = request.headers.authorization;
      if (auth?.startsWith('Bearer ')) {
        try {
          userId = verifyToken(auth.slice(7)).id;
          userIdVerificado = true;
        } catch {
          /* token ausente, inválido ou vencido: segue com o id informado */
        }
      }

      request.log.warn({ tipo: 'falha_referencia', ...parsed.data, userId, userIdVerificado });
      return reply.status(204).send();
    },
  );
}
