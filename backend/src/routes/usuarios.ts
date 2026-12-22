import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import * as bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { authRequired, requirePasswordChange, requireRole } from '../middleware/auth.js';
import { canManageUser, manageableUsersWhere } from '../lib/rbac.js';
import { grafiasDoCargo, listarCargos, resolveCargo } from '../lib/cargo.js';
import { Prisma } from '@prisma/client';
import { userSchema, usuarioQuerySchema } from '@helpdesk/shared';

/** Busca composta só de dígitos e da pontuação do CPF ("123.456", "12345678900"). */
const BUSCA_CPF = /^[\d.\-\s]*\d[\d.\-\s]*$/;

/** Usuários cujo CPF contém os dígitos, qualquer que seja a pontuação gravada. */
async function idsPorCpf(busca: string): Promise<number[]> {
  const digitos = busca.replace(/\D/g, '');
  const linhas = await prisma.$queryRaw<Array<{ id: number }>>`
    SELECT "id" FROM "User" WHERE strpos(regexp_replace("cpf", '\\D', '', 'g'), ${digitos}) > 0`;
  return linhas.map((l) => l.id);
}

export async function usuarioRoutes(fastify: FastifyInstance) {
  // GET /api/usuarios
  fastify.get(
    '/api/usuarios',
    { preHandler: [authRequired, requirePasswordChange, requireRole(['ADMIN', 'DIRETOR', 'GESTOR'])] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const user = request.user!;
      const query = usuarioQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({ error: query.error.format() });
      }
      const { busca, sectorId, cargo, role, situacao, unidadeId, pagina, porPagina } = query.data;
      const agora = new Date();

      // Busca e filtros entram com AND sobre o escopo: nenhum deles o amplia (E4, D8).
      const filtros: Prisma.UserWhereInput[] = [];
      if (busca) {
        const termos: Prisma.UserWhereInput[] = [
          { nome: { contains: busca, mode: 'insensitive' } },
          { email: { contains: busca, mode: 'insensitive' } },
        ];
        if (BUSCA_CPF.test(busca)) termos.push({ id: { in: await idsPorCpf(busca) } });
        filtros.push({ OR: termos });
      }
      if (sectorId) filtros.push({ sectorId });
      if (cargo) filtros.push({ cargo: { in: await grafiasDoCargo(cargo) } });
      if (role) filtros.push({ role });
      if (situacao === 'ATIVO') filtros.push({ ativo: true });
      if (situacao === 'INATIVO') filtros.push({ ativo: false });
      if (situacao === 'BLOQUEADO') filtros.push({ lockedUntil: { gt: agora } });
      if (unidadeId && user.role === 'ADMIN') filtros.push({ unidadeId });

      // A listagem devolve os usuários gerenciáveis segundo a matriz de papéis,
      // mais o próprio usuário logado — que aparece marcado "Você" na interface
      // e pode editar os próprios dados pessoais (design D4).
      const where: Prisma.UserWhereInput = {
        AND: [{ OR: [manageableUsersWhere(user), { id: user.id }] }, ...filtros],
      };
      const [total, users] = await prisma.$transaction([
        prisma.user.count({ where }),
        prisma.user.findMany({
          where,
          include: { unidade: true, sector: true },
          // O id desempata homônimos: sem ele, a paginação poderia repetir ou pular alguém.
          orderBy: [{ nome: 'asc' }, { id: 'asc' }],
          skip: (pagina - 1) * porPagina,
          take: porPagina,
        }),
      ]);

      // Omitir hash de senha no retorno por segurança. `bloqueado` é derivado no servidor
      // para a interface não depender do relógio do navegador.
      const itens = users.map((u) => {
        const { senhaHash, ...userWithoutPassword } = u;
        return { ...userWithoutPassword, bloqueado: u.lockedUntil !== null && u.lockedUntil > agora };
      });

      return reply.send({ itens, total, pagina, porPagina });
    },
  );

  // GET /api/usuarios/cargos — sugestões do campo "Função / Cargo" e do filtro
  fastify.get(
    '/api/usuarios/cargos',
    { preHandler: [authRequired, requirePasswordChange, requireRole(['ADMIN', 'DIRETOR', 'GESTOR'])] },
    async (_request: FastifyRequest, reply: FastifyReply) => reply.send(await listarCargos()),
  );

  // POST /api/usuarios
  fastify.post(
    '/api/usuarios',
    { preHandler: [authRequired, requirePasswordChange, requireRole(['ADMIN', 'DIRETOR', 'GESTOR'])] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const user = request.user!;
      const parseResult = userSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({ error: parseResult.error.format() });
      }

      const { nome, cpf, telefone, email, role, unidadeId: reqUnidadeId, sectorId, cargo, senha } = parseResult.data;

      // Se Diretor/Gestor, força a unidade do usuário logado
      const targetUnidadeId = user.role === 'ADMIN' ? reqUnidadeId : user.unidadeId;

      // Na criação não existe alvo atual, então todo payload fora da matriz de
      // papéis gerenciáveis é recusado com 403 (design D2).
      if (!canManageUser(user, { role, unidadeId: targetUnidadeId, sectorId })) {
        return reply
          .status(403)
          .send({ error: 'Você não tem permissão para cadastrar um usuário com este papel, Unidade ou Tipo de Ocorrência' });
      }

      // Validar e-mail único
      const existingEmail = await prisma.user.findUnique({
        where: { email },
      });
      if (existingEmail) {
        return reply.status(400).send({ error: 'Já existe um usuário com este e-mail' });
      }

      // Validar CPF único — espelha a checagem de e-mail acima para que a
      // duplicidade vire mensagem amigável em vez de erro P2002 cru do Prisma
      const existingCpf = await prisma.user.findUnique({
        where: { cpf },
      });
      if (existingCpf) {
        return reply.status(400).send({ error: 'Já existe um usuário com este CPF' });
      }

      // Senha é obrigatória no cadastro
      if (!senha) {
        return reply.status(400).send({ error: { senha: { _errors: ['A senha temporária é obrigatória para criação do usuário'] } } });
      }

      // Criptografar a senha
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(senha, salt);

      const novoUsuario = await prisma.user.create({
        data: {
          nome,
          cpf,
          telefone,
          email,
          role,
          unidadeId: targetUnidadeId,
          sectorId,
          cargo: await resolveCargo(cargo ?? null),
          senhaHash: hash,
          ativo: true,
          passwordResetRequired: true, // Força alteração no primeiro login
        },
      });

      const { senhaHash, ...userWithoutPassword } = novoUsuario;
      return reply.status(201).send(userWithoutPassword);
    },
  );

  // PUT /api/usuarios/:id
  fastify.put<{ Params: { id: string } }>(
    '/api/usuarios/:id',
    { preHandler: [authRequired, requirePasswordChange, requireRole(['ADMIN', 'DIRETOR', 'GESTOR'])] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) {
        return reply.status(400).send({ error: 'ID inválido' });
      }

      const user = request.user!;
      const parseResult = userSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({ error: parseResult.error.format() });
      }

      const { nome, cpf, telefone, email, role, unidadeId: reqUnidadeId, sectorId, cargo, senha } = parseResult.data;

      // Buscar usuário alvo
      const targetUser = await prisma.user.findUnique({
        where: { id },
      });

      if (!targetUser) {
        return reply.status(404).send({ error: 'Usuário não encontrado' });
      }

      const isSelfEdit = targetUser.id === user.id;

      if (isSelfEdit) {
        // Auto-edição: dados pessoais sim, escopo não. A checagem de matriz é
        // dispensada (o Gestor não gerencia Gestores, mas edita a si mesmo) e em
        // troca papel, Unidade e área precisam ficar como estão — inclusive para
        // o Admin, para que o último Admin não se rebaixe por engano (design D3).
        const mudouArea = (sectorId ?? null) !== (targetUser.sectorId ?? null);
        if (role !== targetUser.role || reqUnidadeId !== targetUser.unidadeId || mudouArea) {
          return reply
            .status(403)
            .send({ error: 'Você não pode alterar o seu próprio papel, Unidade ou Tipo de Ocorrência' });
        }
        // O cargo é de quem gerencia o usuário, não do próprio (E4, D7).
        if (cargo !== undefined && (cargo || null) !== targetUser.cargo) {
          return reply.status(403).send({ error: 'Você não pode alterar a sua própria função' });
        }
      } else if (!canManageUser(user, targetUser)) {
        // Alvo atual fora do escopo, por papel, Unidade ou área → 404, para não
        // revelar que o usuário existe (design D2).
        return reply.status(404).send({ error: 'Usuário não encontrado' });
      }

      // Se Diretor/Gestor, impede alterar para outra unidade que não seja a sua
      let finalUnidadeId = targetUser.unidadeId;
      if (user.role === 'ADMIN') {
        finalUnidadeId = reqUnidadeId;
      } else {
        // Diretor/Gestor não podem mover usuário para outra unidade
        if (reqUnidadeId !== user.unidadeId) {
          return reply.status(403).send({ error: 'Você só pode vincular usuários à sua própria unidade' });
        }
        finalUnidadeId = user.unidadeId;
      }

      // O estado final da edição também precisa caber na matriz: assim uma
      // promoção (Solicitante → Gestor) ou uma troca de área do Técnico é pega
      // pela mesma regra, sem caso especial (design D1, D2).
      if (!isSelfEdit && !canManageUser(user, { role, unidadeId: finalUnidadeId, sectorId })) {
        return reply
          .status(403)
          .send({ error: 'Você não tem permissão para atribuir este papel, Unidade ou Tipo de Ocorrência' });
      }

      // Validar e-mail único (exceto o próprio)
      const existingEmail = await prisma.user.findUnique({
        where: { email },
      });
      if (existingEmail && existingEmail.id !== id) {
        return reply.status(400).send({ error: 'Já existe um usuário com este e-mail' });
      }

      // Validar CPF único (exceto o próprio)
      const existingCpf = await prisma.user.findUnique({
        where: { cpf },
      });
      if (existingCpf && existingCpf.id !== id) {
        return reply.status(400).send({ error: 'Já existe um usuário com este CPF' });
      }

      const updateData: any = {
        nome,
        cpf,
        telefone,
        email,
        role,
        unidadeId: finalUnidadeId,
        sectorId,
      };

      // Ausente = não altera (uma aba com o frontend antigo não apaga o cargo).
      if (!isSelfEdit && cargo !== undefined) {
        updateData.cargo = await resolveCargo(cargo, id);
      }

      // Se forneceu nova senha, atualiza e marca para resetar
      if (senha) {
        const salt = await bcrypt.genSalt(10);
        updateData.senhaHash = await bcrypt.hash(senha, salt);
        updateData.passwordResetRequired = true;
      }

      const usuarioAtualizado = await prisma.user.update({
        where: { id },
        data: updateData,
      });

      const { senhaHash, ...userWithoutPassword } = usuarioAtualizado;
      return reply.send(userWithoutPassword);
    },
  );

  // PATCH /api/usuarios/:id/deactivate
  fastify.patch<{ Params: { id: string }; Querystring: { force?: string } }>(
    '/api/usuarios/:id/deactivate',
    { preHandler: [authRequired, requirePasswordChange, requireRole(['ADMIN', 'DIRETOR', 'GESTOR'])] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) {
        return reply.status(400).send({ error: 'ID inválido' });
      }

      const user = request.user!;

      // Buscar usuário alvo
      const targetUser = await prisma.user.findUnique({
        where: { id },
      });

      if (!targetUser) {
        return reply.status(404).send({ error: 'Usuário não encontrado' });
      }

      // Impedir de se desativar a si próprio — checado antes da matriz para que
      // a mensagem seja a mesma para todos os papéis
      if (user.id === targetUser.id) {
        return reply.status(400).send({ error: 'Você não pode desativar seu próprio usuário' });
      }

      // Alvo fora da matriz de papéis gerenciáveis, da Unidade ou da área → 404
      if (!canManageUser(user, targetUser)) {
        return reply.status(404).send({ error: 'Usuário não encontrado' });
      }

      // Verificar se o usuário é técnico e se tem chamados ativos
      // Como neste change inicial não há tabela de chamados, retornamos 0 chamados.
      const chamadosAtivosCount = 0; 
      
      // Se houver chamados ativos no futuro e o query param force não for true, retornamos o alerta:
      const force = request.query.force === 'true';
      if (targetUser.role === 'TECNICO' && chamadosAtivosCount > 0 && !force) {
        // Exemplo de retorno para solicitar confirmação na UI
        return reply.status(400).send({
          code: 'ACTIVE_TICKETS_WARNING',
          error: `Este técnico possui ${chamadosAtivosCount} chamados ativos sob sua responsabilidade. Deseja realmente desativá-lo?`,
          activeTickets: [/* lista de ids ou chamados */],
        });
      }

      const usuarioDesativado = await prisma.user.update({
        where: { id },
        data: { ativo: false },
      });

      const { senhaHash, ...userWithoutPassword } = usuarioDesativado;
      return reply.send(userWithoutPassword);
    },
  );

  // PATCH /api/usuarios/:id/activate
  // Espelha o deactivate: mesmos papéis, mesmo escopo, mesmo 404 fora da matriz.
  fastify.patch<{ Params: { id: string } }>(
    '/api/usuarios/:id/activate',
    { preHandler: [authRequired, requirePasswordChange, requireRole(['ADMIN', 'DIRETOR', 'GESTOR'])] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) {
        return reply.status(400).send({ error: 'ID inválido' });
      }

      const user = request.user!;

      const targetUser = await prisma.user.findUnique({ where: { id } });
      if (!targetUser) {
        return reply.status(404).send({ error: 'Usuário não encontrado' });
      }

      // Alvo fora da matriz de papéis gerenciáveis, da Unidade ou da área → 404
      if (!canManageUser(user, targetUser)) {
        return reply.status(404).send({ error: 'Usuário não encontrado' });
      }

      if (targetUser.ativo) {
        return reply.status(409).send({ error: 'Este usuário já está ativo' });
      }

      // A senha não é resetada (design D2): se o operador quiser, edita o
      // usuário depois e define uma nova senha temporária. O bloqueio por
      // tentativas malsucedidas, sim, é zerado — senão o usuário volta
      // reativado mas ainda travado.
      const usuarioReativado = await prisma.user.update({
        where: { id },
        data: { ativo: true, failedLoginAttempts: 0, lastFailedLoginAt: null, lockedUntil: null },
      });

      const { senhaHash, ...userWithoutPassword } = usuarioReativado;
      return reply.send(userWithoutPassword);
    },
  );

  // PATCH /api/usuarios/:id/unlock
  // Desbloqueio manual da proteção contra força bruta. Mesmos papéis e escopo do activate;
  // um alvo que não está bloqueado é aceito sem efeito.
  fastify.patch<{ Params: { id: string } }>(
    '/api/usuarios/:id/unlock',
    { preHandler: [authRequired, requirePasswordChange, requireRole(['ADMIN', 'DIRETOR', 'GESTOR'])] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) {
        return reply.status(400).send({ error: 'ID inválido' });
      }

      const targetUser = await prisma.user.findUnique({ where: { id } });
      if (!targetUser || !canManageUser(request.user!, targetUser)) {
        return reply.status(404).send({ error: 'Usuário não encontrado' });
      }

      await prisma.user.update({
        where: { id },
        data: { failedLoginAttempts: 0, lastFailedLoginAt: null, lockedUntil: null },
      });

      return reply.send({ message: 'Usuário desbloqueado' });
    },
  );

  // DELETE /api/usuarios/:id
  // Exclusão definitiva, restrita a usuário inativo e sem nenhum vínculo
  // (design D3). Autoexclusão é impossível por construção: o próprio usuário
  // logado está ativo.
  fastify.delete<{ Params: { id: string } }>(
    '/api/usuarios/:id',
    { preHandler: [authRequired, requirePasswordChange, requireRole(['ADMIN', 'DIRETOR', 'GESTOR'])] },
    async (request, reply) => {
      const id = parseInt(request.params.id);
      if (isNaN(id)) {
        return reply.status(400).send({ error: 'ID inválido' });
      }

      const user = request.user!;

      const targetUser = await prisma.user.findUnique({ where: { id } });
      if (!targetUser) {
        return reply.status(404).send({ error: 'Usuário não encontrado' });
      }

      if (!canManageUser(user, targetUser)) {
        return reply.status(404).send({ error: 'Usuário não encontrado' });
      }

      // Exigir a desativação prévia evita a exclusão acidental de alguém em
      // atividade.
      if (targetUser.ativo) {
        return reply.status(409).send({ error: 'Desative o usuário antes de excluí-lo' });
      }

      // Todas as relações de User são sem onDelete, então qualquer vínculo
      // impede o delete. A contagem é feita antes para que o motivo chegue ao
      // operador como mensagem, e não como erro de banco.
      const [comoSolicitante, comoTecnico, historico, notificacoes] = await Promise.all([
        prisma.ticket.count({ where: { solicitanteId: id } }),
        prisma.ticket.count({ where: { tecnicoId: id } }),
        prisma.ticketHistory.count({ where: { authorId: id } }),
        prisma.notification.count({ where: { userId: id } }),
      ]);

      if (comoSolicitante + comoTecnico + historico + notificacoes > 0) {
        return reply.status(409).send({
          error: 'Este usuário possui histórico no sistema e não pode ser excluído. Mantenha-o inativo.',
        });
      }

      try {
        await prisma.user.delete({ where: { id } });
      } catch (err: any) {
        // Rede de segurança para um vínculo criado entre a contagem e o delete:
        // vira a mesma 409, nunca um erro cru do Prisma.
        if (err?.code === 'P2003') {
          return reply.status(409).send({
            error: 'Este usuário possui histórico no sistema e não pode ser excluído. Mantenha-o inativo.',
          });
        }
        if (err?.code === 'P2025') {
          return reply.status(404).send({ error: 'Usuário não encontrado' });
        }
        throw err;
      }

      return reply.status(204).send();
    },
  );
}
