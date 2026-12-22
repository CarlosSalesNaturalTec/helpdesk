/**
 * Fumaça da proteção contra força bruta (change hotfix-sessao-e-bloqueio-login).
 * Requer o banco local com o seed: `npx tsx backend/src/test-login-throttle.ts`.
 * A passagem do tempo é simulada gravando datas antigas no próprio usuário.
 */
import Fastify from 'fastify';
import { authRoutes } from './routes/auth.js';
import { usuarioRoutes } from './routes/usuarios.js';
import { prisma } from './lib/prisma.js';
import { signToken } from './lib/jwt.js';
import { resetUnknownEmailsForTests } from './lib/login-throttle.js';

const fastify = Fastify({ logger: false });
fastify.register(authRoutes);
fastify.register(usuarioRoutes);

const EMAIL = 'solicitante@helpdesk.com';
const SENHA_CERTA = 'user123';
const INEXISTENTE = 'ninguem-aqui@helpdesk.com';

let falhas = 0;
function assert(nome: string, ok: boolean, detalhe = '') {
  console.log(`  ${ok ? 'Passou ✓' : 'FALHOU ✗'} ${nome}${ok ? '' : ` — ${detalhe}`}`);
  if (!ok) falhas++;
}

async function login(email: string, senha: string) {
  const res = await fastify.inject({ method: 'POST', url: '/api/auth/login', payload: { email, senha } });
  return { status: res.statusCode, body: res.json() as Record<string, unknown> };
}

async function resetUser() {
  await prisma.user.update({
    where: { email: EMAIL },
    data: { failedLoginAttempts: 0, lastFailedLoginAt: null, lockedUntil: null, ativo: true },
  });
}

const minutosAtras = (m: number) => new Date(Date.now() - m * 60 * 1000);

async function run() {
  console.log('\nProteção contra força bruta');

  // Falhas antigas não se acumulam
  await resetUser();
  await prisma.user.update({
    where: { email: EMAIL },
    data: { failedLoginAttempts: 4, lastFailedLoginAt: minutosAtras(16) },
  });
  let r = await login(EMAIL, 'errada');
  assert('falha fora da janela recomeça a contagem', r.status === 401 && r.body.tentativasRestantes === 4, JSON.stringify(r));

  // Tentativas restantes e bloqueio após 5 falhas na janela
  await resetUser();
  const respostasCadastrado: Array<{ status: number; body: Record<string, unknown> }> = [];
  for (let i = 0; i < 5; i++) respostasCadastrado.push(await login(EMAIL, 'errada'));
  assert('3ª falha informa 2 restantes', respostasCadastrado[2].body.tentativasRestantes === 2, JSON.stringify(respostasCadastrado[2]));
  assert('5ª falha bloqueia com 429', respostasCadastrado[4].status === 429 && respostasCadastrado[4].body.code === 'LOGIN_LOCKED', JSON.stringify(respostasCadastrado[4]));

  r = await login(EMAIL, SENHA_CERTA);
  assert('senha certa durante o bloqueio recebe 429', r.status === 429, JSON.stringify(r));

  // Bloqueio expira: senha certa entra e zera
  await prisma.user.update({ where: { email: EMAIL }, data: { lockedUntil: minutosAtras(1), lastFailedLoginAt: minutosAtras(6) } });
  r = await login(EMAIL, SENHA_CERTA);
  const depois = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
  assert('bloqueio expirado permite login', r.status === 200, JSON.stringify(r.body));
  assert('login zera a contagem', depois.failedLoginAttempts === 0 && depois.lastFailedLoginAt === null && depois.lockedUntil === null);

  // Nova falha depois do bloqueio expirar não bloqueia de novo
  await prisma.user.update({
    where: { email: EMAIL },
    data: { failedLoginAttempts: 5, lastFailedLoginAt: minutosAtras(6), lockedUntil: minutosAtras(1) },
  });
  r = await login(EMAIL, 'errada');
  assert('1ª falha depois do bloqueio informa 4 restantes', r.status === 401 && r.body.tentativasRestantes === 4, JSON.stringify(r));

  // E-mail inexistente é indistinguível
  resetUnknownEmailsForTests();
  const respostasInexistente: Array<{ status: number; body: Record<string, unknown> }> = [];
  for (let i = 0; i < 5; i++) respostasInexistente.push(await login(INEXISTENTE, 'errada'));
  const iguais = respostasInexistente.every(
    (resp, i) => resp.status === respostasCadastrado[i].status && JSON.stringify(resp.body) === JSON.stringify(respostasCadastrado[i].body),
  );
  assert('e-mail inexistente recebe a mesma sequência de respostas', iguais, JSON.stringify(respostasInexistente));
  r = await login(INEXISTENTE, 'errada');
  assert('e-mail inexistente também fica bloqueado', r.status === 429, JSON.stringify(r));

  // Reativação zera a contagem
  const admin = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@helpdesk.com' } });
  const tokenAdmin = signToken({
    id: admin.id, nome: admin.nome, email: admin.email, role: admin.role,
    unidadeId: admin.unidadeId, sectorId: admin.sectorId, mustChangePassword: false,
  });
  await prisma.user.update({
    where: { email: EMAIL },
    data: { ativo: false, failedLoginAttempts: 3, lastFailedLoginAt: new Date(), lockedUntil: null },
  });
  const alvo = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
  const resAtivar = await fastify.inject({
    method: 'PATCH', url: `/api/usuarios/${alvo.id}/activate`, headers: { authorization: `Bearer ${tokenAdmin}` },
  });
  const reativado = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
  assert('reativação zera a contagem', resAtivar.statusCode === 200 && reativado.failedLoginAttempts === 0 && reativado.lastFailedLoginAt === null, `${resAtivar.statusCode} ${JSON.stringify(reativado)}`);

  // Desbloqueio manual
  console.log('\nDesbloqueio manual');
  const tokenDe = async (email: string) => {
    const u = await prisma.user.findUniqueOrThrow({ where: { email } });
    return signToken({
      id: u.id, nome: u.nome, email: u.email, role: u.role,
      unidadeId: u.unidadeId, sectorId: u.sectorId, mustChangePassword: false,
    });
  };
  const unlock = async (token: string, alvoId: number) =>
    (await fastify.inject({ method: 'PATCH', url: `/api/usuarios/${alvoId}/unlock`, headers: { authorization: `Bearer ${token}` } })).statusCode;

  await prisma.user.update({
    where: { email: EMAIL },
    data: { failedLoginAttempts: 5, lastFailedLoginAt: new Date(), lockedUntil: new Date(Date.now() + 5 * 60 * 1000) },
  });
  const resLista = await fastify.inject({ method: 'GET', url: '/api/usuarios?porPagina=100', headers: { authorization: `Bearer ${await tokenDe('gestor@helpdesk.com')}` } });
  const linha = (resLista.json() as { itens: Array<{ email: string; bloqueado: boolean }> }).itens.find((u) => u.email === EMAIL);
  assert('listagem sinaliza a conta bloqueada', linha?.bloqueado === true, JSON.stringify(linha));

  const statusGestor = await unlock(await tokenDe('gestor@helpdesk.com'), alvo.id);
  r = await login(EMAIL, SENHA_CERTA);
  assert('Gestor da Unidade desbloqueia o Solicitante', statusGestor === 200 && r.status === 200, `${statusGestor} ${r.status}`);

  const tecnicoTI = await prisma.user.findUniqueOrThrow({ where: { email: 'tecnico@helpdesk.com' } });
  assert('Gestor de outra área recebe 404', (await unlock(await tokenDe('gestor2@helpdesk.com'), tecnicoTI.id)) === 404);
  assert('Solicitante recebe 403', (await unlock(await tokenDe('solicitante2@helpdesk.com'), tecnicoTI.id)) === 403);
  assert('alvo não bloqueado é aceito sem efeito', (await unlock(tokenAdmin, alvo.id)) === 200);

  await resetUser();
  await prisma.$disconnect();
  await fastify.close();
  console.log(falhas === 0 ? '\nTodos os cenários passaram.\n' : `\n${falhas} cenário(s) falharam.\n`);
  process.exitCode = falhas === 0 ? 0 : 1;
}

run().catch(async (err) => {
  console.error(err);
  await resetUser().catch(() => undefined);
  process.exit(1);
});
