import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { criarLocalSchema, editarLocalSchema } from '@helpdesk/shared';
import { prisma } from '../lib/prisma.js';
import { JwtPayload } from '../lib/jwt.js';
import { unitFilter } from '../lib/rbac.js';
import { buscarLocalPorNome, vincularChamadosOutro } from '../lib/local.js';
import { authRequired, requirePasswordChange, requireRole } from '../middleware/auth.js';

/** Quem mantém o cadastro: Admin em qualquer Unidade; Diretor e Gestor na própria (E4, D3). */
const GESTAO = ['ADMIN', 'DIRETOR', 'GESTOR'] as const;
const ehGestao = (user: JwtPayload) => (GESTAO as readonly string[]).includes(user.role);

const unidadeQuery = z.object({
  unidadeId: z.coerce.number().int().positive().optional(),
  /** Inclui os inativos; só para a gestão. */
  inativos: z.enum(['true', 'false']).optional(),
});

/** `unidadeId` do query só vale para o Admin; para os demais é descartado, como no dashboard. */
const unidadeDaConsulta = (user: JwtPayload, informada?: number) =>
  user.role === 'ADMIN' && informada ? informada : user.unidadeId;

const MSG_INATIVO = 'Já existe um local inativo com este nome nesta Unidade. Reative-o.';
const MSG_DUPLICADO = 'Já existe um local com este nome nesta Unidade';

/** Violação do índice único: duas gravações simultâneas passaram pela checagem prévia. */
const ehDuplicado = (err: unknown) => (err as { code?: string })?.code === 'P2002';

export async function locaisRoutes(fastify: FastifyInstance) {
  const autenticado = [authRequired, requirePasswordChange];
  const gestao = [...autenticado, requireRole([...GESTAO])];

  // GET /api/locais — ativos da Unidade; com ?inativos=true, todos (gestão)
  fastify.get('/api/locais', { preHandler: autenticado }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = request.user!;
    const query = unidadeQuery.safeParse(request.query);
    if (!query.success) return reply.status(400).send({ error: query.error.format() });

    const comInativos = query.data.inativos === 'true';
    if (comInativos && !ehGestao(user)) {
      return reply.status(403).send({ error: 'Acesso negado' });
    }

    const locais = await prisma.local.findMany({
      where: {
        unidadeId: unidadeDaConsulta(user, query.data.unidadeId),
        ...(comInativos ? {} : { ativo: true }),
      },
      select: { id: true, nome: true, ativo: true, unidadeId: true },
    });
    // Ordem do português, e não a da collation do banco, que varia entre ambientes.
    locais.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
    return reply.send(locais);
  });

  // GET /api/locais/outros — textos de "Outro" sem vínculo, com a contagem de chamados (D4).
  // `localExistente` preenchido = o cadastro já tem esse nome (inativo, ou ativo mas cadastrado
  // sem passar pelo vínculo): incluir seria recusado, então a tela oferece reativar/vincular.
  fastify.get('/api/locais/outros', { preHandler: gestao }, async (request: FastifyRequest, reply: FastifyReply) => {
    const query = unidadeQuery.safeParse(request.query);
    if (!query.success) return reply.status(400).send({ error: query.error.format() });
    const unidadeId = unidadeDaConsulta(request.user!, query.data.unidadeId);

    const linhas = await prisma.$queryRaw<
      Array<{ texto: string; chamados: number; localId: number | null; localAtivo: boolean | null }>
    >`
      SELECT o."texto", o."chamados", l."id" AS "localId", l."ativo" AS "localAtivo"
      FROM (
        SELECT mode() WITHIN GROUP (ORDER BY "local") AS "texto", count(*)::int AS "chamados"
        FROM "Ticket"
        WHERE COALESCE("localUnidadeId", "unidadeId") = ${unidadeId} AND "localId" IS NULL AND "local" IS NOT NULL
        GROUP BY lower("local")
      ) o
      LEFT JOIN "Local" l ON l."unidadeId" = ${unidadeId} AND lower(l."nome") = lower(o."texto")
      ORDER BY o."chamados" DESC, o."texto" ASC`;

    return reply.send(
      linhas.map(({ texto, chamados, localId, localAtivo }) => ({
        texto,
        chamados,
        localExistente: localId === null ? null : { id: localId, ativo: localAtivo },
      })),
    );
  });

  // POST /api/locais — cria e vincula, na mesma transação, os "Outros" com o mesmo texto
  fastify.post('/api/locais', { preHandler: gestao }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = request.user!;
    const parse = criarLocalSchema.safeParse(request.body);
    if (!parse.success) return reply.status(400).send({ error: parse.error.issues[0].message });

    const { nome } = parse.data;
    const unidadeId = parse.data.unidadeId ?? user.unidadeId;
    const unidade = unitFilter(user, unidadeId)
      ? await prisma.unidade.findUnique({ where: { id: unidadeId }, select: { id: true } })
      : null;
    if (!unidade) return reply.status(404).send({ error: 'Unidade não encontrada' });

    const existente = await buscarLocalPorNome(nome, unidadeId);
    if (existente) {
      return reply.status(409).send({ error: existente.ativo ? MSG_DUPLICADO : MSG_INATIVO });
    }

    try {
      const resultado = await prisma.$transaction(async (tx) => {
        const local = await tx.local.create({ data: { nome, unidadeId } });
        return { ...local, chamadosVinculados: await vincularChamadosOutro(local, tx) };
      });
      return reply.status(201).send(resultado);
    } catch (err) {
      if (ehDuplicado(err)) return reply.status(409).send({ error: MSG_DUPLICADO });
      throw err;
    }
  });

  // PUT /api/locais/:id — renomeia, inativa ou reativa. Os chamados antigos mantêm o texto e o
  // título; um local que termina ativo recolhe os "Outros" com o seu nome, como na criação.
  fastify.put<{ Params: { id: string } }>('/api/locais/:id', { preHandler: gestao }, async (request, reply) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id)) return reply.status(400).send({ error: 'ID inválido' });

    const parse = editarLocalSchema.safeParse(request.body);
    if (!parse.success) return reply.status(400).send({ error: parse.error.issues[0].message });

    const alvo = await prisma.local.findUnique({ where: { id } });
    if (!alvo || !unitFilter(request.user!, alvo.unidadeId)) {
      return reply.status(404).send({ error: 'Local não encontrado' });
    }

    if (parse.data.nome !== undefined) {
      const existente = await buscarLocalPorNome(parse.data.nome, alvo.unidadeId);
      if (existente && existente.id !== id) return reply.status(409).send({ error: MSG_DUPLICADO });
    }

    try {
      const resultado = await prisma.$transaction(async (tx) => {
        const local = await tx.local.update({ where: { id }, data: parse.data });
        return { ...local, chamadosVinculados: local.ativo ? await vincularChamadosOutro(local, tx) : 0 };
      });
      return reply.send(resultado);
    } catch (err) {
      if (ehDuplicado(err)) return reply.status(409).send({ error: MSG_DUPLICADO });
      throw err;
    }
  });
}
