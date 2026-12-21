import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import * as bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { signToken, type JwtPayload } from '../lib/jwt.js';
import type { User } from '@prisma/client';
import { authRequired } from '../middleware/auth.js';
import { loginSchema, changePasswordSchema } from '@helpdesk/shared';
import {
  CLEAN_STATE,
  LOCKED_CODE,
  MSG_INVALID_CREDENTIALS,
  MSG_LOCKED,
  getUnknownEmailState,
  isLocked,
  registerFailure,
  setUnknownEmailState,
  type ThrottleState,
} from '../lib/login-throttle.js';

// Hash bcrypt de uma senha descartável: usado só para igualar o tempo de resposta quando o
// e-mail não existe. Não corresponde a nenhuma conta.
const DUMMY_PASSWORD_HASH = '$2a$10$DlilTAdjbjn0//AOMsGtHu82prG4xR64orXxyrXsN9JqLpZSyLysu';

/** Conteúdo da sessão: login e troca de senha emitem exatamente a mesma estrutura. */
function buildSessionPayload(user: User): JwtPayload {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    unidadeId: user.unidadeId,
    sectorId: user.sectorId,
    mustChangePassword: user.passwordResetRequired,
    nome: user.nome,
  };
}

export async function authRoutes(fastify: FastifyInstance) {
  // POST /api/auth/login
  fastify.post('/api/auth/login', async (request: FastifyRequest, reply: FastifyReply) => {
    const parseResult = loginSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({ error: parseResult.error.format() });
    }

    const { email, senha } = parseResult.data;

    const user = await prisma.user.findUnique({
      where: { email },
    });

    const now = new Date();
    // E-mail cadastrado e não cadastrado seguem a mesma regra e as mesmas respostas: só muda
    // onde o estado da contagem é guardado (ver lib/login-throttle.ts).
    const state: ThrottleState = user
      ? {
          failedLoginAttempts: user.failedLoginAttempts,
          lastFailedLoginAt: user.lastFailedLoginAt,
          lockedUntil: user.lockedUntil,
        }
      : getUnknownEmailState(email, now);

    if (isLocked(state, now)) {
      return reply.status(429).send({ error: MSG_LOCKED, code: LOCKED_CODE });
    }

    // Compara contra um hash fixo quando o e-mail não existe, para igualar o tempo de resposta.
    const isPasswordValid = await bcrypt.compare(senha, user ? user.senhaHash : DUMMY_PASSWORD_HASH);

    if (!user || !isPasswordValid) {
      const next = registerFailure(state, now);
      const { locked, tentativasRestantes, ...persisted } = next;

      if (user) {
        await prisma.user.update({ where: { id: user.id }, data: persisted });
      } else {
        setUnknownEmailState(email, persisted);
      }

      if (locked) {
        return reply.status(429).send({ error: MSG_LOCKED, code: LOCKED_CODE });
      }
      return reply.status(401).send({ error: MSG_INVALID_CREDENTIALS, tentativasRestantes });
    }

    // Se o usuário está desativado
    if (!user.ativo) {
      return reply.status(403).send({
        error: 'Usuário desativado. Entre em contato com o administrador.',
      });
    }

    // Credenciais válidas, resetar tentativas falhas
    await prisma.user.update({
      where: { id: user.id },
      data: CLEAN_STATE,
    });

    const token = signToken(buildSessionPayload(user));

    return reply.send({
      token,
      user: {
        id: user.id,
        nome: user.nome,
        email: user.email,
        role: user.role,
        unidadeId: user.unidadeId,
        sectorId: user.sectorId,
        passwordResetRequired: user.passwordResetRequired,
      },
    });
  });

  // GET /api/auth/me
  fastify.get(
    '/api/auth/me',
    { preHandler: [authRequired] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (!request.user) {
        return reply.status(401).send({ error: 'Não autenticado' });
      }

      const user = await prisma.user.findUnique({
        where: { id: request.user.id },
        include: { unidade: true, sector: true },
      });

      if (!user) {
        return reply.status(404).send({ error: 'Usuário não encontrado' });
      }

      if (!user.ativo) {
        return reply.status(403).send({ error: 'Usuário desativado' });
      }

      return reply.send({
        user: {
          id: user.id,
          nome: user.nome,
          email: user.email,
          role: user.role,
          unidadeId: user.unidadeId,
          sectorId: user.sectorId,
          unidadeNome: user.unidade.nome,
          sectorNome: user.sector?.nome,
          passwordResetRequired: user.passwordResetRequired,
        },
      });
    },
  );

  // POST /api/auth/change-password
  fastify.post(
    '/api/auth/change-password',
    { preHandler: [authRequired] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (!request.user) {
        return reply.status(401).send({ error: 'Não autenticado' });
      }

      const parseResult = changePasswordSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({ error: parseResult.error.format() });
      }

      const { senhaAtual, novaSenha } = parseResult.data;

      const user = await prisma.user.findUnique({
        where: { id: request.user.id },
      });

      if (!user) {
        return reply.status(404).send({ error: 'Usuário não encontrado' });
      }

      // Validar senha atual
      const isPasswordValid = await bcrypt.compare(senhaAtual, user.senhaHash);
      if (!isPasswordValid) {
        return reply.status(400).send({ error: 'Senha atual incorreta' });
      }

      // Gerar hash da nova senha
      const salt = await bcrypt.genSalt(10);
      const novaSenhaHash = await bcrypt.hash(novaSenha, salt);

      // Atualizar no banco e remover flag
      const usuarioAtualizado = await prisma.user.update({
        where: { id: user.id },
        data: {
          senhaHash: novaSenhaHash,
          passwordResetRequired: false,
          ...CLEAN_STATE,
        },
      });

      // Sessão nova, já sem `mustChangePassword` (BUG-01): sem ela o frontend seguiria com o
      // token antigo, ainda marcado, e toda rota com requirePasswordChange responderia 403.
      return reply.send({
        message: 'Senha alterada com sucesso',
        token: signToken(buildSessionPayload(usuarioAtualizado)),
      });
    },
  );
}
