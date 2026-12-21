/**
 * Hora real da resolução (E3, MEL-03).
 *
 * O piso da hora informada é o início do atendimento **atual**: a linha mais recente do
 * histórico que pôs o chamado em `EM_ANDAMENTO` (a atribuição, ou a retomada de Pendente
 * ou de Reaberto). `REATRIBUICAO` não move o piso — o trabalho do técnico anterior conta.
 * Como a resolução só sai de `EM_ANDAMENTO`, esse piso garante que não há Pendente entre a
 * hora informada e o registro, e o desconto de Pendente do TMA segue correto sem ajuste.
 * A regra dos limites em si fica em `validarHoraResolucao()` (`@helpdesk/shared`), comum
 * ao servidor e ao modal.
 */

import { prisma } from './prisma.js';

export async function inicioAtendimentoAtual(ticket: { id: number; criadoEm: Date }): Promise<Date> {
  const ultimo = await prisma.ticketHistory.findFirst({
    where: {
      ticketId: ticket.id,
      OR: [
        { type: 'ATRIBUICAO' },
        { type: 'MUDANCA_STATUS', content: { path: ['to'], equals: 'EM_ANDAMENTO' } },
      ],
    },
    orderBy: { criadoEm: 'desc' },
    select: { criadoEm: true },
  });
  return ultimo?.criadoEm ?? ticket.criadoEm;
}
