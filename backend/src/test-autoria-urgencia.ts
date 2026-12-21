/**
 * Fumaça da change abertura-urgencia-triagem-e-todos-perfis (MEL-01 e MEL-06).
 * Requer o banco local com o seed: `npx tsx backend/src/test-autoria-urgencia.ts`.
 * Os chamados criados aqui são apagados ao final.
 */
import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import { ticketRoutes } from './routes/tickets.js';
import { reportsRoutes } from './routes/reports.js';
import { prisma } from './lib/prisma.js';
import { signToken } from './lib/jwt.js';

const fastify = Fastify({ logger: false });
fastify.register(multipart, { limits: { fileSize: 5 * 1024 * 1024 } });
fastify.register(ticketRoutes);
fastify.register(reportsRoutes);

let falhas = 0;
function assert(nome: string, ok: boolean, detalhe = '') {
  console.log(`  ${ok ? 'Passou ✓' : 'FALHOU ✗'} ${nome}${ok ? '' : ` — ${detalhe}`}`);
  if (!ok) falhas++;
}

const criados: number[] = [];

async function tokenDe(email: string) {
  const u = await prisma.user.findUniqueOrThrow({ where: { email } });
  return signToken({
    id: u.id, nome: u.nome, email: u.email, role: u.role,
    unidadeId: u.unidadeId, sectorId: u.sectorId, mustChangePassword: false,
  });
}

/** POST /api/tickets em multipart, como o formulário envia. */
async function abrir(token: string, campos: Record<string, string>) {
  const boundary = '----fumaca' + Math.random().toString(16).slice(2);
  const corpo = Object.entries(campos)
    .map(([k, v]) => `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`)
    .join('') + `--${boundary}--\r\n`;
  const res = await fastify.inject({
    method: 'POST', url: '/api/tickets', payload: corpo,
    headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
  });
  const body = res.json() as { id?: number };
  if (body.id) criados.push(body.id);
  return { status: res.statusCode, id: body.id as number, body };
}

async function req(token: string, method: 'GET' | 'PATCH' | 'POST', url: string, payload?: object) {
  const res = await fastify.inject({ method, url, payload, headers: { authorization: `Bearer ${token}` } });
  let body: any = null;
  try { body = res.json(); } catch { /* sem corpo */ }
  return { status: res.statusCode, body };
}

async function run() {
  const [tecTI, tecMan, gestorTI, gestorMan, solic, admin] = await Promise.all([
    tokenDe('tecnico@helpdesk.com'), tokenDe('tecnico3@helpdesk.com'),
    tokenDe('gestor@helpdesk.com'), tokenDe('gestor2@helpdesk.com'),
    tokenDe('solicitante@helpdesk.com'), tokenDe('admin@helpdesk.com'),
  ]);
  const manutencao = await prisma.sector.findFirstOrThrow({ where: { nome: 'Manutenção' } });
  const ptMan = await prisma.problemType.findFirstOrThrow({ where: { sectorId: manutencao.id, ativo: true } });
  const base = { descricao: 'Chamado do teste de fumaça do E1.', sectorId: String(manutencao.id), problemTypeId: String(ptMan.id) };

  console.log('\nUrgência na abertura (MEL-01)');
  const doSolic = await abrir(solic, { ...base, local: 'Sala Fumaça 1', urgencia: 'CRITICA' });
  let t = await prisma.ticket.findUniqueOrThrow({ where: { id: doSolic.id } });
  assert('urgência enviada pelo Solicitante é desconsiderada', doSolic.status === 201 && t.urgencia === null, JSON.stringify(doSolic));
  const hAbertura = await prisma.ticketHistory.findFirstOrThrow({ where: { ticketId: doSolic.id, type: 'ABERTURA' } });
  assert('ABERTURA registra urgência nula', (hAbertura.content as any).urgencia === null, JSON.stringify(hAbertura.content));

  const doGestor = await abrir(gestorTI, { ...base, local: 'Sala Fumaça 2', urgencia: 'ALTA' });
  t = await prisma.ticket.findUniqueOrThrow({ where: { id: doGestor.id } });
  assert('Gestor informa a urgência ao abrir', doGestor.status === 201 && t.urgencia === 'ALTA', JSON.stringify(doGestor));

  console.log('\nAutor fora do escopo (MEL-06)');
  const doTecTI = await abrir(tecTI, { ...base, local: 'Sala Fumaça 3', urgencia: '' });
  t = await prisma.ticket.findUniqueOrThrow({ where: { id: doTecTI.id } });
  assert('Técnico de TI abre para a Manutenção sem urgência', doTecTI.status === 201 && t.urgencia === null && t.sectorId === manutencao.id);
  const id = doTecTI.id;
  assert('autor vê o detalhe', (await req(tecTI, 'GET', `/api/tickets/${id}`)).status === 200);
  assert('autor vê o histórico', (await req(tecTI, 'GET', `/api/tickets/${id}/history`)).status === 200);
  assert('autor envia mensagem', (await req(tecTI, 'POST', `/api/tickets/${id}/messages`, { content: 'Alguma novidade?' })).status === 201);
  assert('autor corrige o local', (await req(tecTI, 'PATCH', `/api/tickets/${id}/local`, { local: 'Sala Fumaça 3B' })).status === 200);
  assert('autor não assume (403)', (await req(tecTI, 'PATCH', `/api/tickets/${id}/assign`)).status === 403);
  assert('autor não muda status (403)', (await req(tecTI, 'PATCH', `/api/tickets/${id}/status`, { status: 'AGUARDANDO', mensagem: 'Aguardando peça' })).status === 403);
  assert('autor não classifica (403)', (await req(tecTI, 'PATCH', `/api/tickets/${id}/urgencia`, { urgencia: 'BAIXA' })).status === 403);
  assert('Técnico de TI segue sem ver chamado de Manutenção de outra pessoa (404)', (await req(tecTI, 'GET', `/api/tickets/${doSolic.id}`)).status === 404);
  assert('Gestor de TI não vê chamado de Manutenção alheio (404)', (await req(gestorTI, 'GET', `/api/tickets/${doTecTI.id}`)).status === 404);
  assert('Gestor de TI vê o que abriu na Manutenção', (await req(gestorTI, 'GET', `/api/tickets/${doGestor.id}`)).status === 200);

  console.log('\nListagens');
  const fila = await req(tecTI, 'GET', '/api/tickets?limit=100');
  const ids = (b: any) => ((b?.data ?? b) as Array<{ id: number }>).map((x) => x.id);
  assert('fila do Técnico de TI não inclui o que ele abriu na Manutenção', !ids(fila.body).includes(id));
  const meus = await req(tecTI, 'GET', '/api/tickets?meus=true&limit=100');
  const meusIds = ids(meus.body);
  assert('"Meus Chamados" traz o chamado aberto na Manutenção', meusIds.includes(id));
  const meusTickets = await prisma.ticket.findMany({ where: { id: { in: meusIds } } });
  const tecTIUser = await prisma.user.findUniqueOrThrow({ where: { email: 'tecnico@helpdesk.com' } });
  assert('"Meus Chamados" só tem chamados do próprio usuário', meusTickets.every((x) => x.solicitanteId === tecTIUser.id));
  const aClass = await req(gestorMan, 'GET', '/api/tickets?urgencia=A_CLASSIFICAR&limit=100');
  const aClassIds = ids(aClass.body);
  const aClassTickets = await prisma.ticket.findMany({ where: { id: { in: aClassIds } } });
  assert('filtro "A classificar" traz só urgência vazia', aClassIds.includes(doSolic.id) && aClassTickets.every((x) => x.urgencia === null));

  console.log('\nClassificação (PATCH /urgencia)');
  assert('Técnico do escopo não atribuído recebe 403', (await req(tecMan, 'PATCH', `/api/tickets/${doSolic.id}/urgencia`, { urgencia: 'ALTA' })).status === 403);
  assert('Solicitante recebe 403', (await req(solic, 'PATCH', `/api/tickets/${doSolic.id}/urgencia`, { urgencia: 'ALTA' })).status === 403);
  assert('Gestor de outra área recebe 404', (await req(gestorTI, 'PATCH', `/api/tickets/${doSolic.id}/urgencia`, { urgencia: 'ALTA' })).status === 404);
  assert('valor nulo é recusado (400)', (await req(gestorMan, 'PATCH', `/api/tickets/${doSolic.id}/urgencia`, { urgencia: null })).status === 400);
  assert('Técnico da Manutenção assume o chamado do Técnico de TI', (await req(tecMan, 'PATCH', `/api/tickets/${id}/assign`)).status === 200);
  let r = await req(tecMan, 'PATCH', `/api/tickets/${id}/urgencia`, { urgencia: 'MEDIA' });
  assert('técnico atribuído classifica', r.status === 200 && r.body.urgencia === 'MEDIA', JSON.stringify(r));
  const edicoes = () => prisma.ticketHistory.findMany({ where: { ticketId: id, type: 'EDICAO' }, orderBy: { criadoEm: 'asc' } });
  let ev = (await edicoes()).filter((e) => (e.content as any).campo === 'urgencia');
  assert('EDICAO de null para MEDIA', ev.length === 1 && (ev[0].content as any).de === null && (ev[0].content as any).para === 'MEDIA', JSON.stringify(ev.map((e) => e.content)));
  r = await req(tecMan, 'PATCH', `/api/tickets/${id}/urgencia`, { urgencia: 'MEDIA' });
  ev = (await edicoes()).filter((e) => (e.content as any).campo === 'urgencia');
  assert('mesmo valor não gera evento', r.status === 200 && ev.length === 1);
  r = await req(gestorMan, 'PATCH', `/api/tickets/${id}/urgencia`, { urgencia: 'ALTA' });
  assert('Gestor do escopo reclassifica', r.status === 200 && r.body.urgencia === 'ALTA');
  assert('Admin classifica', (await req(admin, 'PATCH', `/api/tickets/${doSolic.id}/urgencia`, { urgencia: 'BAIXA' })).status === 200);

  console.log('\nFechamento por quem abriu');
  r = await req(tecMan, 'PATCH', `/api/tickets/${id}/status`, { status: 'RESOLVIDO', solucao: 'Infiltração vedada e parede seca.' });
  assert('Técnico da Manutenção resolve', r.status === 200, JSON.stringify(r));
  r = await req(tecTI, 'PATCH', `/api/tickets/${id}/close`, { nota: 5 });
  assert('Técnico de TI (autor) fecha e avalia', r.status === 200, JSON.stringify(r));
  assert('chamado fechado recusa a classificação (422)', (await req(gestorMan, 'PATCH', `/api/tickets/${id}/urgencia`, { urgencia: 'BAIXA' })).status === 422);
  assert('autor reabre o chamado', (await req(tecTI, 'PATCH', `/api/tickets/${id}/reopen`, { motivo: 'A infiltração voltou depois da chuva.' })).status === 200);

  console.log('\nRelatórios');
  // Um chamado ainda sem classificação no período, para a categoria existir na distribuição.
  await abrir(solic, { ...base, local: 'Sala Fumaça 4' });
  r = await req(admin, 'GET', '/api/reports/metrics?dimensao=prioridade&periodo=30');
  const rotulos = (r.body?.distribuicao ?? []).map((d: any) => d.label);
  assert('distribuição por urgência rotula o vazio como "A classificar"', rotulos.includes('A classificar') && !rotulos.includes('Desconhecido') && !rotulos.includes('CRITICA'), JSON.stringify(rotulos));
}

async function limpar() {
  if (criados.length === 0) return;
  await prisma.notification.deleteMany({ where: { ticketId: { in: criados } } });
  await prisma.satisfaction.deleteMany({ where: { ticketId: { in: criados } } });
  await prisma.ticketHistory.deleteMany({ where: { ticketId: { in: criados } } });
  await prisma.ticket.deleteMany({ where: { id: { in: criados } } });
}

run()
  .then(async () => {
    await limpar();
    console.log(falhas === 0 ? '\nTodos os cenários passaram.\n' : `\n${falhas} cenário(s) falharam.\n`);
    process.exitCode = falhas === 0 ? 0 : 1;
  })
  .catch(async (err) => {
    console.error(err);
    process.exitCode = 1;
    await limpar().catch(() => undefined);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await fastify.close();
  });
