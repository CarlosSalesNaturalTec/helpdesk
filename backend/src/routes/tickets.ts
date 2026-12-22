import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authRequired, requirePasswordChange, requireRole } from '../middleware/auth.js';
import { scopeWhere, inRoleScope, canViewTicket, serviceAccessError, podeTransferir } from '../lib/rbac.js';
import { validateTransition } from '../lib/workflow.js';
import { NotificationService } from '../services/notification.js';
import { armazenamentoConfigurado } from '../lib/storage.js';
import { AnexoErro, lerMultipart, validarArquivos, enviarAnexos, apagarAnexos } from '../lib/attachment.js';
import { LocalErro, resolverLocalDoChamado, buildTicketTitulo, unidadeDoLocal } from '../lib/local.js';
import { resolvePendenciaMotivo, listPendenciaMotivos } from '../lib/pendencia.js';
import { inicioAtendimentoAtual } from '../lib/resolucao.js';
import {
  createTicketSchema,
  ticketStatusSchema,
  assignTicketSchema,
  satisfactionSchema,
  ticketQuerySchema,
  updateTicketLocalSchema,
  classificarUrgenciaSchema,
  transferTicketSchema,
  STATUS_TRANSFERIVEIS,
  URGENCIA_A_CLASSIFICAR,
  AnexoOrigemEnum,
  validarHoraResolucao,
} from '@helpdesk/shared';

const MSG_SEM_DIREITO_TRANSFERIR =
  'Apenas o técnico responsável, o Gestor, o Diretor ou o Administrador podem transferir este chamado.';
const MSG_ARMAZENAMENTO_AUSENTE = 'Configuração de armazenamento ausente (GCS_BUCKET_NAME).';

/** Anexos no detalhe: ordem de envio, com o autor. */
const ANEXOS_INCLUDE = {
  orderBy: { criadoEm: 'asc' as const },
  select: {
    id: true, origem: true, url: true, nome: true, tipo: true, tamanho: true, criadoEm: true,
    enviadoPor: { select: { id: true, nome: true } },
  },
};

/** Tira do payload as colunas de anexo legadas (só existem para a migração da E2). */
function semAnexoLegado<T extends { anexoUrl?: unknown; anexoNome?: unknown; anexoTipo?: unknown; anexoTamanho?: unknown }>(t: T) {
  const { anexoUrl: _u, anexoNome: _n, anexoTipo: _t, anexoTamanho: _s, ...resto } = t;
  return resto;
}


export async function ticketRoutes(fastify: FastifyInstance) {
  // 1. Criar Chamado (multipart/form-data com anexo opcional)
  fastify.post(
    '/api/tickets',
    { preHandler: [authRequired, requirePasswordChange] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const user = request.user!;
      let campos: Record<string, string>;
      let arquivos: Awaited<ReturnType<typeof lerMultipart>>['arquivos'];
      try {
        ({ campos, arquivos } = await lerMultipart(request));
        validarArquivos(arquivos);
      } catch (err) {
        if (err instanceof AnexoErro) return reply.status(err.status).send({ error: err.message });
        throw err;
      }

      // Converter campos numéricos
      const rawData = {
        // Um dos dois: `localId` (cadastro) ou `local` ("Outro"). Um frontend antigo só manda o texto.
        localId: campos['localId'] ? Number(campos['localId']) : undefined,
        local: campos['local'] || undefined,
        descricao: campos['descricao'],
        sectorId: campos['sectorId'] ? parseInt(campos['sectorId'], 10) : undefined,
        problemTypeId: campos['problemTypeId'] ? parseInt(campos['problemTypeId'], 10) : undefined,
        // O Solicitante não classifica a urgência (MEL-01): o valor enviado por ele é
        // desconsiderado, e não recusado, para não quebrar uma aba aberta com o frontend
        // antigo durante o deploy. Para os demais perfis é opcional; vazio = "A classificar".
        urgencia: user.role === 'SOLICITANTE' ? undefined : campos['urgencia'] || undefined,
      };

      // Validar campos via Zod (schema compartilhado)
      const parseResult = createTicketSchema.safeParse(rawData);
      if (!parseResult.success) {
        return reply.status(400).send({ error: parseResult.error.format() });
      }

      const { descricao, sectorId, problemTypeId } = parseResult.data;
      const urgencia = parseResult.data.urgencia ?? null;

      if (arquivos.length > 0 && !armazenamentoConfigurado()) {
        return reply.status(500).send({ error: MSG_ARMAZENAMENTO_AUSENTE });
      }

      // O título não vem do cliente: o servidor o compõe a partir do Tipo de Problema e do local.
      const problemType = await prisma.problemType.findUnique({
        where: { id: problemTypeId },
        select: { nome: true },
      });
      if (!problemType) {
        return reply.status(400).send({ error: 'Tipo de problema inválido' });
      }

      let localResolvido: Awaited<ReturnType<typeof resolverLocalDoChamado>>;
      try {
        localResolvido = await resolverLocalDoChamado(parseResult.data, user.unidadeId);
      } catch (err) {
        if (err instanceof LocalErro) return reply.status(400).send({ error: err.message });
        throw err;
      }
      const { texto: local, localId } = localResolvido;
      const titulo = buildTicketTitulo(problemType.nome, local);

      // O chamado nasce antes dos anexos: o id compõe o caminho dos objetos. Se o envio falhar,
      // os arquivos já enviados e o chamado são desfeitos (nada fica pela metade).
      const ticket = await prisma.ticket.create({
        data: {
          titulo,
          local,
          localId,
          descricao,
          sectorId,
          problemTypeId,
          urgencia,
          solicitanteId: user.id,
          unidadeId: user.unidadeId,
          status: 'ABERTO',
        },
      });

      if (arquivos.length > 0) {
        try {
          const enviados = await enviarAnexos(ticket.id, arquivos);
          await prisma.ticketAttachment.createMany({
            data: enviados.map((a) => ({ ...a, ticketId: ticket.id, origem: 'ABERTURA' as const, enviadoPorId: user.id })),
          });
        } catch (err) {
          await prisma.ticket.delete({ where: { id: ticket.id } });
          if (err instanceof AnexoErro) return reply.status(err.status).send({ error: err.message });
          throw err;
        }
      }

      await prisma.ticketHistory.create({
        data: {
          ticketId: ticket.id,
          type: 'ABERTURA',
          content: {
            local, descricao, sectorId, problemTypeId, urgencia,
            ...(arquivos.length > 0 ? { anexos: arquivos.map((a) => a.nome) } : {}),
          },
          authorId: user.id,
        },
      });

      await NotificationService.notifyNovoChamado(ticket.id, user.id);

      return reply.status(201).send({
        id: ticket.id,
        numero: ticket.numero.toString(),
        status: ticket.status,
        criadoEm: ticket.criadoEm,
        message: 'Chamado criado com sucesso!',
      });
    }
  );

  // 2. Listar Chamados (com busca, filtro e escopo)
  fastify.get(
    '/api/tickets',
    { preHandler: [authRequired, requirePasswordChange] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const queryParse = ticketQuerySchema.safeParse(request.query);
      if (!queryParse.success) {
        return reply.status(400).send({ error: queryParse.error.format() });
      }

      const { search, status, urgencia, meus, unidadeId, page, limit, sectorId, problemTypeId } = queryParse.data;
      const user = request.user!;

      let whereClause: any = {};

      // Filtro de status: um ou mais valores (união)
      if (status) {
        whereClause.status = status.length === 1 ? status[0] : { in: status };
      }
      if (urgencia) {
        // "A classificar" é a urgência ainda vazia (MEL-01).
        whereClause.urgencia = urgencia === URGENCIA_A_CLASSIFICAR ? null : urgencia;
      }

      // Filtros adicionais. unidadeId do query só é honrado para Admin (espelha dashboard.ts);
      // para os demais papéis é descartado em silêncio.
      if (unidadeId && user.role === 'ADMIN') {
        whereClause.unidadeId = unidadeId;
      }
      if (sectorId) {
        whereClause.sectorId = sectorId;
      }
      if (problemTypeId) {
        whereClause.problemTypeId = problemTypeId;
      }

      // Escopo por papel aplicado POR ÚLTIMO: nenhum parâmetro do query pode sobrescrever
      // a Unidade/Tipo de Ocorrência derivados de scopeWhere(user).
      // "Meus Chamados" (MEL-06) troca o escopo pela autoria: só o que o próprio usuário abriu,
      // em qualquer Tipo de Ocorrência. Nunca soma os dois — a fila de atendimento continua
      // sendo só scopeWhere(), e os chamados que o usuário abriu fora dela ficam aqui.
      if (user.role === 'SOLICITANTE' || meus) {
        whereClause.solicitanteId = user.id;
      } else {
        Object.assign(whereClause, scopeWhere(user));
      }

      // Aplicar busca textual (titulo, descricao, local, solicitante.nome, unidade.nome).
      // Descrição e local entram porque o título deixou de ser redigido pelo Solicitante:
      // sem eles, procurar por uma palavra do problema ou pela localidade não acharia nada.
      if (search) {
        whereClause.AND = [
          ...(whereClause.AND || []),
          {
            OR: [
              { titulo: { contains: search, mode: 'insensitive' } },
              { descricao: { contains: search, mode: 'insensitive' } },
              { local: { contains: search, mode: 'insensitive' } },
              { solicitante: { nome: { contains: search, mode: 'insensitive' } } },
              { unidade: { nome: { contains: search, mode: 'insensitive' } } },
            ],
          },
        ];
      }

      const total = await prisma.ticket.count({ where: whereClause });
      const tickets = await prisma.ticket.findMany({
        where: whereClause,
        include: {
          solicitante: {
            select: { id: true, nome: true, email: true },
          },
          tecnico: {
            select: { id: true, nome: true, email: true },
          },
          unidade: {
            select: { id: true, nome: true },
          },
          sector: {
            select: { id: true, nome: true },
          },
          problemType: {
            select: { id: true, nome: true },
          },
          _count: {
            select: { history: true, anexos: true },
          },
        },
        orderBy: { criadoEm: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      });

      const formattedData = tickets.map((t) => ({
        ...semAnexoLegado(t),
        numero: t.numero.toString(),
        anexosCount: t._count.anexos,
      }));

      reply.header('X-Total-Count', total.toString());
      return reply.send({
        data: formattedData,
        total,
        page,
        limit,
      });
    }
  );



  // 3. Endpoints de Apoio (devem ficar antes das rotas com parâmetro :id para evitar conflito)
  fastify.get(
    '/api/tickets/niveis-urgencia',
    { preHandler: [authRequired, requirePasswordChange] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const niveis = [
        { label: 'Baixa', value: 'BAIXA' },
        { label: 'Média', value: 'MEDIA' },
        { label: 'Alta', value: 'ALTA' },
        { label: 'Crítica', value: 'CRITICA' },
      ];
      return reply.send(niveis);
    }
  );

  // 3a. Razões de pendência já registradas, para as sugestões do campo
  // "Razão da Pendência". Precisa ficar ANTES de GET /api/tickets/:id, senão o Fastify
  // casa :id = "razoes-pendencia" (mesma armadilha de niveis-urgencia).
  fastify.get(
    '/api/tickets/razoes-pendencia',
    {
      // Papéis enumerados pelo requisito: o campo só existe no modal do Técnico, e
      // `scopeWhere()` devolve `{}` para o Solicitante — deixá-lo entrar aqui exporia
      // as razões de toda a rede a quem só pode ver os próprios chamados.
      preHandler: [
        authRequired,
        requirePasswordChange,
        requireRole(['TECNICO', 'GESTOR', 'DIRETOR', 'ADMIN']),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const user = request.user!;
      const queryParse = z
        .object({ sectorId: z.coerce.number().int().positive().optional() })
        .safeParse(request.query);
      if (!queryParse.success) {
        return reply.status(400).send({ error: queryParse.error.format() });
      }

      // O eixo das razões é o Tipo de Ocorrência: "Aguardando material" é vocabulário
      // genérico, e por Unidade cada uma redigitaria tudo desde zero. O isolamento entre
      // Unidades continua valendo — ele vem de `scopeWhere()`, que prende Técnico, Gestor
      // e Diretor à própria Unidade; só o Admin vê além, e pode estreitar com ?sectorId=.
      const scope: { unidadeId?: number; sectorId?: number } = { ...scopeWhere(user) };
      if (user.role === 'ADMIN' && queryParse.data.sectorId) {
        scope.sectorId = queryParse.data.sectorId;
      }

      return reply.send(await listPendenciaMotivos(scope));
    }
  );

  // 3b. Destinatários elegíveis para reatribuição
  // Endpoint dedicado ao chamado: reaproveita o escopo do PATCH /:id/reassign e
  // devolve só id, nome e papel — o modal deixa de baixar CPF, telefone e e-mail
  // de toda a Unidade para montar um dropdown (design D5). Não conflita com
  // GET /api/tickets/:id porque o número de segmentos é diferente.
  fastify.get<{ Params: { id: string } }>(
    '/api/tickets/:id/reassign-candidates',
    { preHandler: [authRequired, requirePasswordChange, requireRole(['GESTOR', 'DIRETOR', 'ADMIN'])] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) return reply.status(400).send({ error: 'ID inválido' });

      const ticket = await prisma.ticket.findUnique({ where: { id } });
      if (!ticket) return reply.status(404).send({ error: 'Chamado não encontrado' });

      const user = request.user!;
      // Mesmo escopo da reatribuição: Gestor só enxerga chamados da própria área
      const acesso = serviceAccessError(user, ticket);
      if (acesso === 404) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }
      if (acesso === 403) {
        return reply.status(403).send({ error: 'Esta ação é da equipe que atende o chamado.' });
      }

      const candidatos = await prisma.user.findMany({
        where: {
          ativo: true,
          unidadeId: ticket.unidadeId,
          sectorId: ticket.sectorId,
          role: { in: ['TECNICO', 'GESTOR'] },
        },
        select: { id: true, nome: true, role: true },
        orderBy: { nome: 'asc' },
      });

      return reply.send(candidatos);
    }
  );

  // 3c. Pares Unidade × Tipo de Ocorrência com equipe ativa, para a tela avisar quando o destino
  // da transferência não tem quem atenda (MEL-04, D7). Só identificadores: nada sobre pessoas.
  fastify.get<{ Params: { id: string } }>(
    '/api/tickets/:id/transfer-destinos',
    { preHandler: [authRequired, requirePasswordChange] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) return reply.status(400).send({ error: 'ID inválido' });

      const user = request.user!;
      const ticket = await prisma.ticket.findUnique({ where: { id } });
      if (!ticket || !canViewTicket(user, ticket)) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }
      if (!podeTransferir(user, ticket)) {
        return reply.status(403).send({ error: MSG_SEM_DIREITO_TRANSFERIR });
      }

      const pares = await prisma.user.findMany({
        where: { ativo: true, role: { in: ['TECNICO', 'GESTOR'] }, sectorId: { not: null } },
        distinct: ['unidadeId', 'sectorId'],
        select: { unidadeId: true, sectorId: true },
      });
      return reply.send(pares);
    }
  );

  // 4. Obter Detalhes do Chamado
  fastify.get<{ Params: { id: string } }>(
    '/api/tickets/:id',
    { preHandler: [authRequired, requirePasswordChange] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) {
        return reply.status(400).send({ error: 'ID inválido' });
      }

      const ticket = await prisma.ticket.findUnique({
        where: { id },
        include: {
          solicitante: {
            select: { id: true, nome: true, email: true, cargo: true },
          },
          tecnico: {
            select: { id: true, nome: true, email: true },
          },
          unidade: {
            select: { id: true, nome: true },
          },
          sector: {
            select: { id: true, nome: true },
          },
          problemType: {
            select: { id: true, nome: true },
          },
          localUnidade: {
            select: { id: true, nome: true },
          },
          _count: {
            select: { history: true },
          },
          anexos: ANEXOS_INCLUDE,
        },
      });

      if (!ticket) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }

      // Validar escopo de visualização
      const user = request.user!;
      // Quem abriu vê o chamado mesmo fora do seu escopo de atendimento (MEL-06).
      if (!canViewTicket(user, ticket)) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }

      return reply.send({
        ...semAnexoLegado(ticket),
        numero: ticket.numero.toString(),
      });
    }
  );

  // 5. Obter Histórico do Chamado
  fastify.get<{ Params: { id: string } }>(
    '/api/tickets/:id/history',
    { preHandler: [authRequired, requirePasswordChange] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) {
        return reply.status(400).send({ error: 'ID inválido' });
      }

      const ticket = await prisma.ticket.findUnique({
        where: { id },
      });

      if (!ticket) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }

      // Validar escopo de visualização
      const user = request.user!;
      // Quem abriu vê o chamado mesmo fora do seu escopo de atendimento (MEL-06).
      if (!canViewTicket(user, ticket)) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }

      const history = await prisma.ticketHistory.findMany({
        where: { ticketId: id },
        include: {
          author: {
            select: { id: true, nome: true, role: true },
          },
        },
        orderBy: { criadoEm: 'asc' },
      });

      return reply.send(history);
    }
  );

  // 5b. Acrescentar anexos (POST /api/tickets/:id/anexos) — MEL-02 e MEL-05.
  // Origem ABERTURA: só quem abriu o chamado, até o fechamento.
  // Origem CONCLUSAO (comprovação): a equipe com direito de atendimento — o Técnico só se for o
  // atribuído —, com o chamado Em Andamento, Pendente ou Resolvido.
  fastify.post<{ Params: { id: string } }>(
    '/api/tickets/:id/anexos',
    { preHandler: [authRequired, requirePasswordChange] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) return reply.status(400).send({ error: 'ID inválido' });
      const user = request.user!;

      const ticket = await prisma.ticket.findUnique({ where: { id } });
      if (!ticket || !canViewTicket(user, ticket)) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }

      let campos: Record<string, string>;
      let arquivos: Awaited<ReturnType<typeof lerMultipart>>['arquivos'];
      try {
        ({ campos, arquivos } = await lerMultipart(request));
      } catch (err) {
        if (err instanceof AnexoErro) return reply.status(err.status).send({ error: err.message });
        throw err;
      }

      const origemParse = AnexoOrigemEnum.safeParse(campos['origem'] ?? 'ABERTURA');
      if (!origemParse.success) {
        return reply.status(400).send({ error: 'Origem inválida: use ABERTURA ou CONCLUSAO' });
      }
      const origem = origemParse.data;

      if (origem === 'ABERTURA') {
        if (ticket.solicitanteId !== user.id) {
          return reply.status(403).send({ error: 'Apenas quem abriu o chamado anexa arquivos à abertura.' });
        }
        if (ticket.status === 'FECHADO') {
          return reply.status(422).send({ error: 'Não é possível anexar arquivos a um chamado fechado. Reabra-o primeiro.' });
        }
      } else {
        const podeComprovar =
          inRoleScope(user, ticket) && (user.role !== 'TECNICO' || ticket.tecnicoId === user.id);
        if (!podeComprovar) {
          return reply.status(403).send({ error: 'A comprovação é anexada pela equipe que atende o chamado.' });
        }
        if (!['EM_ANDAMENTO', 'AGUARDANDO', 'RESOLVIDO'].includes(ticket.status)) {
          return reply.status(422).send({ error: 'A comprovação pode ser anexada com o chamado Em Andamento, Pendente ou Resolvido.' });
        }
      }

      if (arquivos.length === 0) {
        return reply.status(400).send({ error: 'Selecione ao menos um arquivo.' });
      }
      try {
        validarArquivos(arquivos);
      } catch (err) {
        if (err instanceof AnexoErro) return reply.status(err.status).send({ error: err.message });
        throw err;
      }
      if (!armazenamentoConfigurado()) {
        return reply.status(500).send({ error: MSG_ARMAZENAMENTO_AUSENTE });
      }

      let enviados;
      try {
        enviados = await enviarAnexos(id, arquivos);
      } catch (err) {
        if (err instanceof AnexoErro) {
          fastify.log.error(err);
          return reply.status(err.status).send({ error: err.message });
        }
        throw err;
      }

      const nomes = enviados.map((a) => a.nome).join(', ');
      const criados = await prisma.$transaction([
        ...enviados.map((a) =>
          prisma.ticketAttachment.create({
            data: { ...a, ticketId: id, origem, enviadoPorId: user.id },
            select: ANEXOS_INCLUDE.select,
          }),
        ),
        prisma.ticketHistory.create({
          data: {
            ticketId: id,
            type: 'EDICAO',
            content: { campo: 'anexos', origem, de: null, para: nomes, editadoPor: user.nome },
            authorId: user.id,
          },
        }),
      ]);

      return reply.status(201).send({
        anexos: criados.slice(0, enviados.length),
        message: origem === 'CONCLUSAO' ? 'Comprovação anexada.' : 'Anexos adicionados.',
      });
    }
  );

  // 5c. Remover um anexo (DELETE /api/tickets/:id/anexos/:anexoId) — só quem o enviou, até o fechamento.
  fastify.delete<{ Params: { id: string; anexoId: string } }>(
    '/api/tickets/:id/anexos/:anexoId',
    { preHandler: [authRequired, requirePasswordChange] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      const anexoId = parseInt(request.params.anexoId);
      if (isNaN(id) || isNaN(anexoId)) return reply.status(400).send({ error: 'ID inválido' });
      const user = request.user!;

      const ticket = await prisma.ticket.findUnique({ where: { id } });
      if (!ticket || !canViewTicket(user, ticket)) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }

      const anexo = await prisma.ticketAttachment.findFirst({ where: { id: anexoId, ticketId: id } });
      if (!anexo) return reply.status(404).send({ error: 'Anexo não encontrado' });

      if (anexo.enviadoPorId !== user.id) {
        return reply.status(403).send({ error: 'Só quem enviou o arquivo pode removê-lo.' });
      }
      if (ticket.status === 'FECHADO') {
        return reply.status(422).send({ error: 'Não é possível remover anexos de um chamado fechado.' });
      }

      await prisma.$transaction([
        prisma.ticketAttachment.delete({ where: { id: anexoId } }),
        prisma.ticketHistory.create({
          data: {
            ticketId: id,
            type: 'EDICAO',
            content: { campo: 'anexos', origem: anexo.origem, de: anexo.nome, para: null, editadoPor: user.nome },
            authorId: user.id,
          },
        }),
      ]);
      // O objeto é apagado depois do registro: uma falha aqui deixa só um arquivo órfão no bucket,
      // nunca um anexo listado que não abre.
      await apagarAnexos([anexo.url]);

      return reply.send({ message: 'Anexo removido.' });
    }
  );

  // 6. Auto-atribuição de Chamado (Técnico assume)
  fastify.patch<{ Params: { id: string } }>(
    '/api/tickets/:id/assign',
    { preHandler: [authRequired, requirePasswordChange, requireRole(['TECNICO', 'GESTOR', 'DIRETOR'])] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) return reply.status(400).send({ error: 'ID inválido' });

      const ticket = await prisma.ticket.findUnique({ where: { id } });
      if (!ticket) return reply.status(404).send({ error: 'Chamado não encontrado' });

      const user = request.user!;
      // Validar escopo de Unidade e Setor (Gestor/Técnico só assumem chamados da sua área)
      const acesso = serviceAccessError(user, ticket);
      if (acesso === 404) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }
      if (acesso === 403) {
        return reply.status(403).send({ error: 'Esta ação é da equipe que atende o chamado.' });
      }

      // Bloqueio de chamados fechados (Tarefa 6.5)
      if (ticket.status === 'FECHADO') {
        return reply.status(422).send({ error: 'Não é possível modificar um chamado que já está fechado. Reabra-o primeiro.' });
      }

      if (ticket.status !== 'ABERTO' && ticket.status !== 'REABERTO') {
        return reply.status(400).send({ error: 'Apenas chamados nos status Aberto ou Reaberto podem ser assumidos.' });
      }

      const currentStatus = ticket.status;
      const nextStatus = 'EM_ANDAMENTO';

      const updatedTicket = await prisma.ticket.update({
        where: { id },
        data: {
          tecnicoId: user.id,
          status: nextStatus,
        },
      });

      // Registrar histórico de atribuição e mudança de status
      await prisma.ticketHistory.create({
        data: {
          ticketId: id,
          type: 'ATRIBUICAO',
          content: {
            tecnicoId: user.id,
            tecnicoNome: user.nome,
          },
          authorId: user.id,
        },
      });

      await prisma.ticketHistory.create({
        data: {
          ticketId: id,
          type: 'MUDANCA_STATUS',
          content: {
            from: currentStatus,
            to: nextStatus,
          },
          authorId: user.id,
        },
      });

      await NotificationService.notifyAssigned(updatedTicket).catch(err => fastify.log.error(err));

      return reply.send({
        id: updatedTicket.id,
        numero: updatedTicket.numero.toString(),
        status: updatedTicket.status,
        tecnicoId: updatedTicket.tecnicoId,
        message: 'Chamado atribuído a você com sucesso!',
      });
    }
  );

  // 7. Reatribuição de Chamado (Gestor/Diretor)
  fastify.patch<{ Params: { id: string } }>(
    '/api/tickets/:id/reassign',
    { preHandler: [authRequired, requirePasswordChange, requireRole(['GESTOR', 'DIRETOR', 'ADMIN'])] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) return reply.status(400).send({ error: 'ID inválido' });

      const parseResult = assignTicketSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({ error: parseResult.error.format() });
      }

      const { tecnicoId } = parseResult.data;
      if (!tecnicoId) {
        return reply.status(400).send({ error: 'O técnico de destino (tecnicoId) é obrigatório.' });
      }

      const ticket = await prisma.ticket.findUnique({ where: { id } });
      if (!ticket) return reply.status(404).send({ error: 'Chamado não encontrado' });

      if (ticket.status === 'FECHADO') {
        return reply.status(422).send({ error: 'Não é possível reatribuir um chamado fechado.' });
      }

      const user = request.user!;
      // Validar escopo de Unidade e Setor (Gestor só reatribui chamados da sua própria área)
      const acesso = serviceAccessError(user, ticket);
      if (acesso === 404) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }
      if (acesso === 403) {
        return reply.status(403).send({ error: 'Esta ação é da equipe que atende o chamado.' });
      }

      // Validar se o técnico de destino existe e pertence à mesma Unidade
      const tecnicoDestino = await prisma.user.findUnique({ where: { id: tecnicoId } });
      if (!tecnicoDestino || (tecnicoDestino.role !== 'TECNICO' && tecnicoDestino.role !== 'GESTOR')) {
        return reply.status(400).send({ error: 'O usuário destino deve possuir o papel de Técnico ou Gestor.' });
      }

      if (tecnicoDestino.unidadeId !== ticket.unidadeId) {
        return reply.status(400).send({ error: 'O Técnico destino deve pertencer à mesma Unidade do chamado.' });
      }

      if (tecnicoDestino.sectorId !== ticket.sectorId) {
        return reply.status(400).send({ error: 'O destinatário não pertence ao Tipo de Ocorrência do chamado.' });
      }

      const currentStatus = ticket.status;
      let nextStatus = currentStatus;
      // Se estiver Aberto ou Reaberto, atribuição coloca Em Andamento
      if (currentStatus === 'ABERTO' || currentStatus === 'REABERTO') {
        nextStatus = 'EM_ANDAMENTO';
      }

      const updatedTicket = await prisma.ticket.update({
        where: { id },
        data: {
          tecnicoId,
          status: nextStatus,
        },
      });

      // Registrar reatribuição no histórico
      await prisma.ticketHistory.create({
        data: {
          ticketId: id,
          type: 'REATRIBUICAO',
          content: {
            tecnicoId,
            tecnicoNome: tecnicoDestino.nome,
            atribuidoPor: user.nome,
          },
          authorId: user.id,
        },
      });

      if (nextStatus !== currentStatus) {
        await prisma.ticketHistory.create({
          data: {
            ticketId: id,
            type: 'MUDANCA_STATUS',
            content: {
              from: currentStatus,
              to: nextStatus,
            },
            authorId: user.id,
          },
        });
      }

      await NotificationService.notifyReassignment(updatedTicket, tecnicoId, user.id).catch(err => fastify.log.error(err));

      return reply.send({
        id: updatedTicket.id,
        numero: updatedTicket.numero.toString(),
        status: updatedTicket.status,
        tecnicoId: updatedTicket.tecnicoId,
        message: `Chamado reatribuído com sucesso para ${tecnicoDestino.nome}!`,
      });
    }
  );

  // 7b. Transferir o chamado para a fila de outro Tipo de Ocorrência e/ou Unidade (MEL-04).
  //
  // Transferir é mudar unidadeId/sectorId: o destino passa a ver e a origem deixa de ver pelas
  // regras de escopo de sempre, sem exceção. A volta a ABERTO não passa por validateTransition()
  // porque só existe aqui — em ALLOWED_TRANSITIONS, ela valeria também em PATCH /:id/status.
  // Recusas: 404 a quem não vê, 403 a quem vê sem o direito, 422 pelo status, 409 se o chamado
  // mudou entre a leitura e a gravação.
  fastify.patch<{ Params: { id: string } }>(
    '/api/tickets/:id/transfer',
    { preHandler: [authRequired, requirePasswordChange] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) return reply.status(400).send({ error: 'ID inválido' });

      const user = request.user!;
      const ticket = await prisma.ticket.findUnique({
        where: { id },
        include: {
          unidade: { select: { nome: true } },
          sector: { select: { nome: true } },
          problemType: { select: { nome: true } },
          tecnico: { select: { id: true, nome: true } },
        },
      });
      if (!ticket || !canViewTicket(user, ticket)) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }
      if (!podeTransferir(user, ticket)) {
        return reply.status(403).send({ error: MSG_SEM_DIREITO_TRANSFERIR });
      }
      if (!STATUS_TRANSFERIVEIS.includes(ticket.status)) {
        return reply.status(422).send({ error: 'Chamados resolvidos ou fechados não podem ser transferidos.' });
      }

      const parseResult = transferTicketSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({ error: parseResult.error.issues[0].message });
      }
      const { unidadeId, sectorId, problemTypeId } = parseResult.data;
      const observacao = parseResult.data.observacao || undefined;

      if (unidadeId === ticket.unidadeId && sectorId === ticket.sectorId) {
        return reply.status(400).send({ error: 'O chamado já está nesta Unidade e neste Tipo de Ocorrência.' });
      }
      const [unidade, sector, problemType] = await Promise.all([
        prisma.unidade.findUnique({ where: { id: unidadeId }, select: { nome: true } }),
        prisma.sector.findFirst({ where: { id: sectorId, ativo: true }, select: { nome: true } }),
        prisma.problemType.findFirst({ where: { id: problemTypeId, sectorId, ativo: true }, select: { nome: true } }),
      ]);
      if (!unidade) return reply.status(400).send({ error: 'Unidade de destino inválida.' });
      if (!sector) return reply.status(400).send({ error: 'Tipo de ocorrência de destino inválido ou inativo.' });
      if (!problemType) {
        return reply.status(400).send({ error: 'Escolha um tipo de problema ativo do tipo de ocorrência de destino.' });
      }

      // O ambiente físico não acompanha a transferência (D6); de volta à Unidade dele, zera.
      const unidadeLocal = unidadeDoLocal(ticket);
      const statusAnterior = ticket.status;

      const transferido = await prisma.$transaction(async (tx) => {
        const { count } = await tx.ticket.updateMany({
          where: {
            id,
            status: statusAnterior,
            tecnicoId: ticket.tecnicoId,
            unidadeId: ticket.unidadeId,
            sectorId: ticket.sectorId,
          },
          data: {
            unidadeId,
            sectorId,
            problemTypeId,
            localUnidadeId: unidadeLocal !== unidadeId ? unidadeLocal : null,
            // Chamado anterior ao campo Local não tem de que compor: mantém o título.
            ...(ticket.local ? { titulo: buildTicketTitulo(problemType.nome, ticket.local) } : {}),
            status: 'ABERTO',
            tecnicoId: null,
            pendenciaMotivo: null,
          },
        });
        if (count === 0) return false;

        await tx.ticketHistory.create({
          data: {
            ticketId: id,
            type: 'REATRIBUICAO',
            // Guarda os nomes além dos ids: eles podem mudar, e a origem deixa de constar do chamado.
            content: {
              transferencia: true,
              de: {
                unidadeId: ticket.unidadeId, unidadeNome: ticket.unidade.nome,
                sectorId: ticket.sectorId, sectorNome: ticket.sector.nome,
                problemTypeId: ticket.problemTypeId, problemTypeNome: ticket.problemType?.nome ?? null,
              },
              para: {
                unidadeId, unidadeNome: unidade.nome,
                sectorId, sectorNome: sector.nome,
                problemTypeId, problemTypeNome: problemType.nome,
              },
              transferidoPor: user.nome,
              ...(ticket.tecnico ? { tecnicoAnterior: ticket.tecnico.nome } : {}),
              ...(observacao ? { observacao } : {}),
            },
            authorId: user.id,
          },
        });
        // O TMA reconstrói os intervalos destas linhas: sem ela, a pendência seguiria contando.
        if (statusAnterior !== 'ABERTO') {
          await tx.ticketHistory.create({
            data: {
              ticketId: id,
              type: 'MUDANCA_STATUS',
              content: { from: statusAnterior, to: 'ABERTO' },
              authorId: user.id,
            },
          });
        }
        return true;
      });
      if (!transferido) {
        return reply.status(409).send({ error: 'O chamado foi alterado por outra pessoa. Atualize a página e tente de novo.' });
      }

      await NotificationService.notifyTransferencia(id, {
        autorId: user.id,
        tecnicoAnteriorId: ticket.tecnicoId,
        origem: `${ticket.sector.nome} (${ticket.unidade.nome})`,
        destino: `${sector.nome} (${unidade.nome})`,
      }).catch((err) => fastify.log.error(err));

      return reply.send({
        id,
        numero: ticket.numero.toString(),
        status: 'ABERTO',
        /** Falso quando quem transferiu deixou de ver o chamado: a tela volta à lista (D9). */
        visivel: canViewTicket(user, { solicitanteId: ticket.solicitanteId, unidadeId, sectorId }),
        message: `Chamado #${ticket.numero} transferido para ${sector.nome} — ${unidade.nome}.`,
      });
    }
  );

  // 8. Transição Geral de Status (Máquina de Estados)
  fastify.patch<{ Params: { id: string } }>(
    '/api/tickets/:id/status',
    { preHandler: [authRequired, requirePasswordChange, requireRole(['TECNICO', 'GESTOR', 'DIRETOR', 'ADMIN'])] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) return reply.status(400).send({ error: 'ID inválido' });

      const parseResult = ticketStatusSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({ error: parseResult.error.format() });
      }

      const { status: newStatus, mensagem, solucao, resolvidoEm: resolvidoEmInformado } = parseResult.data;

      // Bloquear caminhos que possuam endpoints dedicados
      if (newStatus === 'FECHADO' || newStatus === 'REABERTO') {
        return reply.status(400).send({
          error: 'Utilize os endpoints dedicados para as ações de fechamento (/close, /admin-close) ou reabertura (/reopen).',
        });
      }

      const ticket = await prisma.ticket.findUnique({ where: { id } });
      if (!ticket) return reply.status(404).send({ error: 'Chamado não encontrado' });

      if (ticket.status === 'FECHADO') {
        return reply.status(422).send({ error: 'Não é possível alterar o status de um chamado fechado. Reabra-o primeiro.' });
      }

      const user = request.user!;
      const acesso = serviceAccessError(user, ticket);
      if (acesso === 404) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }
      if (acesso === 403) {
        return reply.status(403).send({ error: 'Esta ação é da equipe que atende o chamado.' });
      }

      // Validar transição na máquina de estados (Tarefa 6.1)
      if (!validateTransition(ticket.status, newStatus)) {
        return reply.status(400).send({
          error: `Transição inválida: de ${ticket.status} para ${newStatus}.`,
        });
      }

      // Validar que possui técnico antes de mover para EM_ANDAMENTO
      if (newStatus === 'EM_ANDAMENTO' && !ticket.tecnicoId) {
        return reply.status(400).send({ error: 'O chamado deve possuir um Técnico atribuído para ser colocado Em Andamento.' });
      }

      // Hora real da resolução (E3): a informada pelo Técnico, entre o início do atendimento
      // atual e agora; sem o campo, vale a hora do registro. Fora de RESOLVIDO, é ignorada.
      let resolvidoEm: Date | null = null;
      if (newStatus === 'RESOLVIDO') {
        const agora = new Date();
        resolvidoEm = resolvidoEmInformado ? new Date(resolvidoEmInformado) : agora;
        if (resolvidoEmInformado) {
          const erro = validarHoraResolucao(resolvidoEm, await inicioAtendimentoAtual(ticket), agora);
          if (erro) return reply.status(422).send({ error: erro });
        }
      }

      // Razão da Pendência: ao entrar em pendência, grava-se a grafia já usada no Tipo de
      // Ocorrência quando houver (para o <datalist> não acumular variações quase idênticas);
      // ao retomar, a coluna é zerada — ela responde "por que está parado agora", e manter a
      // razão num chamado ativo exibiria pendência obsoleta. O TicketHistory abaixo segue
      // como trilha de auditoria, de onde o TMA já reconstrói os intervalos.
      const razaoPendencia =
        newStatus === 'AGUARDANDO'
          ? await resolvePendenciaMotivo(mensagem ?? '', ticket.sectorId)
          : null;

      const updatedTicket = await prisma.ticket.update({
        where: { id },
        data: {
          status: newStatus,
          ...(newStatus === 'AGUARDANDO'
            ? { pendenciaMotivo: razaoPendencia }
            : newStatus === 'EM_ANDAMENTO'
            ? { pendenciaMotivo: null }
            : newStatus === 'RESOLVIDO'
            ? { resolvidoEm }
            : {}),
        },
      });

      // Registrar mudança no histórico (com os dados condicionais exigidos na Tarefa 6.3)
      await prisma.ticketHistory.create({
        data: {
          ticketId: id,
          type: 'MUDANCA_STATUS',
          content: {
            from: ticket.status,
            to: newStatus,
            mensagem: newStatus === 'AGUARDANDO' ? razaoPendencia ?? undefined : undefined,
            solucao: newStatus === 'RESOLVIDO' ? solucao : undefined,
            resolvidoEm: resolvidoEm ? resolvidoEm.toISOString() : undefined,
          },
          authorId: user.id,
        },
      });

      if (newStatus === 'AGUARDANDO') {
        await NotificationService.notifyAguardando(updatedTicket, razaoPendencia ?? '').catch(err => fastify.log.error(err));
      } else if (newStatus === 'RESOLVIDO') {
        await NotificationService.notifyResolved(updatedTicket).catch(err => fastify.log.error(err));
      }

      return reply.send({
        id: updatedTicket.id,
        numero: updatedTicket.numero.toString(),
        status: updatedTicket.status,
        message: `Status atualizado com sucesso para ${newStatus}!`,
      });
    }
  );

  // 9. Fechar Chamado com Avaliação (Pelo Solicitante)
  fastify.patch<{ Params: { id: string } }>(
    '/api/tickets/:id/close',
    { preHandler: [authRequired, requirePasswordChange] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) return reply.status(400).send({ error: 'ID inválido' });

      const parseResult = satisfactionSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({ error: parseResult.error.format() });
      }

      const { nota } = parseResult.data;

      const ticket = await prisma.ticket.findUnique({ where: { id } });
      if (!ticket) return reply.status(404).send({ error: 'Chamado não encontrado' });

      const user = request.user!;
      if (!canViewTicket(user, ticket)) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }
      // Quem abriu o chamado fecha e avalia, qualquer que seja o seu papel (MEL-06)
      if (ticket.solicitanteId !== user.id) {
        return reply.status(403).send({ error: 'Apenas o solicitante deste chamado pode fechá-lo e avaliá-lo.' });
      }

      if (ticket.status !== 'RESOLVIDO') {
        return reply.status(400).send({ error: 'Apenas chamados no status Resolvido podem ser fechados pelo solicitante.' });
      }

      const [updatedTicket] = await prisma.$transaction([
        prisma.ticket.update({
          where: { id },
          data: { status: 'FECHADO' },
        }),
        prisma.satisfaction.create({
          data: {
            ticketId: id,
            nota,
          },
        }),
        prisma.ticketHistory.create({
          data: {
            ticketId: id,
            type: 'FECHAMENTO',
            content: {
              nota,
              fechadoPor: user.nome,
            },
            authorId: user.id,
          },
        }),
      ]);

      return reply.send({
        id: updatedTicket.id,
        numero: updatedTicket.numero.toString(),
        status: updatedTicket.status,
        message: 'Chamado fechado e avaliado com sucesso!',
      });
    }
  );

  // 10. Fechamento Administrativo (Gestor/Diretor)
  fastify.patch<{ Params: { id: string } }>(
    '/api/tickets/:id/admin-close',
    { preHandler: [authRequired, requirePasswordChange, requireRole(['GESTOR', 'DIRETOR', 'ADMIN'])] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) return reply.status(400).send({ error: 'ID inválido' });

      const ticket = await prisma.ticket.findUnique({ where: { id } });
      if (!ticket) return reply.status(404).send({ error: 'Chamado não encontrado' });

      const user = request.user!;
      const acesso = serviceAccessError(user, ticket);
      if (acesso === 404) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }
      if (acesso === 403) {
        return reply.status(403).send({ error: 'Esta ação é da equipe que atende o chamado.' });
      }

      if (ticket.status !== 'RESOLVIDO') {
        return reply.status(400).send({ error: 'Apenas chamados no status Resolvido podem ser fechados.' });
      }

      const { motivo } = (request.body as { motivo?: string }) || {};

      const [updatedTicket] = await prisma.$transaction([
        prisma.ticket.update({
          where: { id },
          data: { status: 'FECHADO' },
        }),
        prisma.ticketHistory.create({
          data: {
            ticketId: id,
            type: 'FECHAMENTO',
            content: {
              adminClose: true,
              motivo: motivo || 'Fechamento administrativo.',
              fechadoPor: user.nome,
            },
            authorId: user.id,
          },
        }),
      ]);

      // Nota: Tarefa 8.3 garante que chamados fechados administrativamente NÃO geram registro em Satisfaction

      await NotificationService.notifyAdminClose(updatedTicket).catch(err => fastify.log.error(err));

      return reply.send({
        id: updatedTicket.id,
        numero: updatedTicket.numero.toString(),
        status: updatedTicket.status,
        message: 'Chamado fechado administrativamente com sucesso.',
      });
    }
  );

  // 11. Reabrir Chamado (Solicitante / Técnico / Gestor / Diretor)
  fastify.patch<{ Params: { id: string } }>(
    '/api/tickets/:id/reopen',
    { preHandler: [authRequired, requirePasswordChange] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) return reply.status(400).send({ error: 'ID inválido' });

      const { motivo } = (request.body as { motivo?: string }) || {};
      if (!motivo || motivo.trim().length < 10) {
        return reply.status(400).send({ error: 'O motivo da reabertura é obrigatório (mínimo 10 caracteres).' });
      }

      const ticket = await prisma.ticket.findUnique({ where: { id } });
      if (!ticket) return reply.status(404).send({ error: 'Chamado não encontrado' });

      if (ticket.status !== 'FECHADO') {
        return reply.status(400).send({ error: 'Apenas chamados no status Fechado podem ser reabertos.' });
      }

      const user = request.user!;
      // Reabrem: quem abriu o chamado e a equipe que o tem no escopo.
      if (!canViewTicket(user, ticket)) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }

      const [updatedTicket] = await prisma.$transaction([
        prisma.ticket.update({
          where: { id },
          // A resolução anterior deixa de valer; o histórico preserva as duas horas dela.
          data: { status: 'REABERTO', resolvidoEm: null },
        }),
        prisma.ticketHistory.create({
          data: {
            ticketId: id,
            type: 'REABERTURA',
            content: {
              motivo,
              reabertoPor: user.nome,
            },
            authorId: user.id,
          },
        }),
      ]);

      await NotificationService.notifyReopened(updatedTicket, motivo || '').catch(err => fastify.log.error(err));

      return reply.send({
        id: updatedTicket.id,
        numero: updatedTicket.numero.toString(),
        status: updatedTicket.status,
        message: 'Chamado reaberto com sucesso!',
      });
    }
  );

  // 11b. Corrigir a Localidade do Chamado (Solicitante dono / Técnico atribuído / Gestor / Diretor / Admin)
  //
  // O código de recusa distingue dois casos de propósito (design D1): quem não enxerga o
  // chamado recebe 404, pela convenção do repositório de não revelar sua existência; quem
  // o enxerga nas demais rotas mas não pode corrigi-lo recebe 403 — devolver 404 a quem já
  // lê o chamado seria incoerente.
  fastify.patch<{ Params: { id: string } }>(
    '/api/tickets/:id/local',
    { preHandler: [authRequired, requirePasswordChange] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) return reply.status(400).send({ error: 'ID inválido' });

      const parseResult = updateTicketLocalSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({ error: parseResult.error.format() });
      }

      const ticket = await prisma.ticket.findUnique({
        where: { id },
        include: { problemType: { select: { nome: true } } },
      });
      if (!ticket) return reply.status(404).send({ error: 'Chamado não encontrado' });

      const user = request.user!;

      // Escopo de visão — mesma regra de GET /api/tickets/:id
      if (!canViewTicket(user, ticket)) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }

      // Direito de edição: quem abriu sempre corrige; da equipe, o Técnico só corrige o que
      // atende, e Gestor/Diretor/Admin corrigem o que está no seu escopo.
      const podeCorrigirLocal = ticket.solicitanteId === user.id
        || (inRoleScope(user, ticket) && (user.role !== 'TECNICO' || ticket.tecnicoId === user.id));
      if (!podeCorrigirLocal) {
        return reply.status(403).send({
          error: 'Apenas o técnico atribuído ao chamado pode corrigir a localidade.',
        });
      }

      // Chamado fechado é registro histórico (design D2)
      if (ticket.status === 'FECHADO') {
        return reply.status(422).send({
          error: "Este chamado está fechado. Para continuar, utilize a opção 'Reabrir Chamado'.",
        });
      }

      // A grafia canônica que importa é a da Unidade onde fica a sala, não a de quem corrige
      // (design D4) nem, num chamado transferido, a de quem o atende (MEL-04).
      const localAnterior = ticket.local;
      let localResolvido: Awaited<ReturnType<typeof resolverLocalDoChamado>>;
      try {
        localResolvido = await resolverLocalDoChamado(parseResult.data, unidadeDoLocal(ticket));
      } catch (err) {
        if (err instanceof LocalErro) return reply.status(400).send({ error: err.message });
        throw err;
      }
      const { texto: localNovo, localId } = localResolvido;

      if (localNovo === localAnterior) {
        // O texto não mudou: não registra evento nem notifica, para não poluir a linha do
        // tempo. O vínculo com o cadastro, se mudou, é ajustado em silêncio.
        if (localId !== ticket.localId) {
          await prisma.ticket.update({ where: { id }, data: { localId } });
        }
        return reply.send({
          id: ticket.id,
          numero: ticket.numero.toString(),
          local: ticket.local,
          localId,
          titulo: ticket.titulo,
          message: 'A localidade informada já era a do chamado.',
        });
      }

      // O título é derivado e persistido: se o local muda e o título não acompanha, ele
      // passa a apontar um lugar que o chamado não tem mais (design D3). Chamado antigo
      // sem Tipo de Problema não tem de que compor — mantém o título que já tinha.
      const titulo = ticket.problemType
        ? buildTicketTitulo(ticket.problemType.nome, localNovo)
        : ticket.titulo;

      const [updatedTicket] = await prisma.$transaction([
        prisma.ticket.update({
          where: { id },
          data: { local: localNovo, localId, titulo },
        }),
        prisma.ticketHistory.create({
          data: {
            ticketId: id,
            type: 'EDICAO',
            content: {
              campo: 'local',
              de: localAnterior,
              para: localNovo,
              editadoPor: user.nome,
            },
            authorId: user.id,
          },
        }),
      ]);

      await NotificationService.notifyLocalCorrigido(
        updatedTicket,
        localAnterior,
        localNovo,
        user.id
      ).catch((err) => fastify.log.error(err));

      return reply.send({
        id: updatedTicket.id,
        numero: updatedTicket.numero.toString(),
        local: updatedTicket.local,
        localId: updatedTicket.localId,
        titulo: updatedTicket.titulo,
        message: 'Localidade do chamado corrigida com sucesso!',
      });
    }
  );

  // 11c. Classificar a Urgência (técnico atribuído / Gestor / Diretor / Admin) — MEL-01
  //
  // Mesmo padrão de recusas de /local: 404 a quem não vê o chamado; 403 a quem o vê sem o
  // direito (Solicitante, Técnico não atribuído, autor fora do escopo); 422 em fechado.
  fastify.patch<{ Params: { id: string } }>(
    '/api/tickets/:id/urgencia',
    { preHandler: [authRequired, requirePasswordChange] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) return reply.status(400).send({ error: 'ID inválido' });

      const parseResult = classificarUrgenciaSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({ error: parseResult.error.format() });
      }

      const ticket = await prisma.ticket.findUnique({ where: { id } });
      if (!ticket) return reply.status(404).send({ error: 'Chamado não encontrado' });

      const user = request.user!;
      if (!canViewTicket(user, ticket)) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }

      // Classificam: o técnico responsável pelo chamado e, no seu escopo, Gestor, Diretor e
      // Admin (decisão do cliente para o MEL-01). Autoria não dá esse direito.
      const podeClassificar = inRoleScope(user, ticket) && (
        user.role === 'TECNICO' ? ticket.tecnicoId === user.id : user.role !== 'SOLICITANTE'
      );
      if (!podeClassificar) {
        return reply.status(403).send({
          error: 'Apenas o técnico responsável, o Gestor, o Diretor ou o Administrador podem classificar a urgência.',
        });
      }

      if (ticket.status === 'FECHADO') {
        return reply.status(422).send({
          error: "Este chamado está fechado. Para continuar, utilize a opção 'Reabrir Chamado'.",
        });
      }

      const urgenciaAnterior = ticket.urgencia;
      const urgenciaNova = parseResult.data.urgencia;

      if (urgenciaNova === urgenciaAnterior) {
        // Nada mudou: sem evento, para não poluir a linha do tempo.
        return reply.send({
          id: ticket.id,
          numero: ticket.numero.toString(),
          urgencia: ticket.urgencia,
          message: 'O chamado já tinha essa urgência.',
        });
      }

      const [updatedTicket] = await prisma.$transaction([
        prisma.ticket.update({
          where: { id },
          data: { urgencia: urgenciaNova },
        }),
        prisma.ticketHistory.create({
          data: {
            ticketId: id,
            type: 'EDICAO',
            content: {
              campo: 'urgencia',
              de: urgenciaAnterior,
              para: urgenciaNova,
              editadoPor: user.nome,
            },
            authorId: user.id,
          },
        }),
      ]);

      return reply.send({
        id: updatedTicket.id,
        numero: updatedTicket.numero.toString(),
        urgencia: updatedTicket.urgencia,
        message: 'Urgência do chamado classificada com sucesso!',
      });
    }
  );

  // 12. Enviar Mensagem no Chamado
  fastify.post<{ Params: { id: string } }>(
    '/api/tickets/:id/messages',
    { preHandler: [authRequired, requirePasswordChange] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) return reply.status(400).send({ error: 'ID inválido' });

      const zMessageSchema = z.object({
        content: z.string().min(1).max(2000),
      });

      const parseResult = zMessageSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({ error: parseResult.error.format() });
      }

      const { content } = parseResult.data;

      const ticket = await prisma.ticket.findUnique({
        where: { id },
      });

      if (!ticket) return reply.status(404).send({ error: 'Chamado não encontrado' });

      if (ticket.status === 'FECHADO') {
        return reply.status(422).send({
          error: "Este chamado está fechado. Para continuar, utilize a opção 'Reabrir Chamado'.",
        });
      }

      const user = request.user!;
      const isSolicitante = ticket.solicitanteId === user.id;
      if (!canViewTicket(user, ticket)) {
        return reply.status(404).send({ error: 'Chamado não encontrado' });
      }

      // Uma mensagem não altera o status. A pendência representa bloqueio de terceiros
      // (material, equipamento, fornecedor) e uma resposta do Solicitante não o desfaz —
      // retomar o chamado aqui reiniciava a contagem do TMA, que desconta justamente o
      // tempo em pendência. A retomada é ação explícita do Técnico ("Retomar Atendimento").
      // O aviso ao Técnico permanece: ver notifyMessageInAguardando abaixo.
      const originalStatus = ticket.status;

      // Registrar mensagem no histórico
      const historyRecord = await prisma.ticketHistory.create({
        data: {
          ticketId: id,
          type: 'MENSAGEM',
          content: {
            mensagem: content,
          },
          authorId: user.id,
        },
      });

      // Disparar notificações
      if (isSolicitante) {
        if (originalStatus === 'AGUARDANDO') {
          // E-mail + Visual no Aguardando
          await NotificationService.notifyMessageInAguardando(ticket.id, content).catch(err => fastify.log.error(err));
        } else if (ticket.tecnicoId) {
          // Notificação apenas visual para o técnico em mensagens normais
          await NotificationService.create(
            ticket.tecnicoId,
            ticket.id,
            'MENSAGEM',
            `Nova mensagem no chamado #${ticket.numero} pelo solicitante`
          ).catch(err => fastify.log.error(err));
        }
      } else {
        // Técnico/Gestor/Diretor/Admin enviou mensagem -> notificar o Solicitante (apenas visual para mensagens comuns)
        await NotificationService.create(
          ticket.solicitanteId,
          ticket.id,
          'MENSAGEM',
          `Nova mensagem no chamado #${ticket.numero} pelo técnico`
        ).catch(err => fastify.log.error(err));
      }

      return reply.status(201).send({
        id: historyRecord.id,
        content: historyRecord.content,
        type: historyRecord.type,
        criadoEm: historyRecord.criadoEm,
        author: {
          id: user.id,
          nome: user.nome,
          role: user.role,
        },
        status: originalStatus,
      });
    }
  );
}
