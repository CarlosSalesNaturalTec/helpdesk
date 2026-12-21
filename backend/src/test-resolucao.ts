/**
 * Fumaça da change resolucao-data-hora-real (E3, MEL-03).
 * Requer o banco local com o seed: `npx tsx backend/src/test-resolucao.ts`.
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
const H = 3600_000;
const MIN = 60_000;

async function tokenDe(email: string) {
  const u = await prisma.user.findUniqueOrThrow({ where: { email } });
  return signToken({
    id: u.id, nome: u.nome, email: u.email, role: u.role,
    unidadeId: u.unidadeId, sectorId: u.sectorId, mustChangePassword: false,
  });
}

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
  return body.id as number;
}

async function req(token: string, method: 'GET' | 'PATCH' | 'POST', url: string, payload?: object) {
  const res = await fastify.inject({ method, url, payload, headers: { authorization: `Bearer ${token}` } });
  let body: any = null;
  try { body = res.json(); } catch { /* sem corpo */ }
  return { status: res.statusCode, body };
}

/** Recua no tempo a abertura e todo o histórico já gravado do chamado. */
async function recuar(id: number, aberturaMs: number, demaisMs: number) {
  await prisma.ticket.update({ where: { id }, data: { criadoEm: new Date(Date.now() - aberturaMs) } });
  await prisma.ticketHistory.updateMany({ where: { ticketId: id, type: 'ABERTURA' }, data: { criadoEm: new Date(Date.now() - aberturaMs) } });
  await prisma.ticketHistory.updateMany({ where: { ticketId: id, NOT: { type: 'ABERTURA' } }, data: { criadoEm: new Date(Date.now() - demaisMs) } });
}

const SOLUCAO = 'Serviço concluído em campo pelo teste de fumaça.';

async function run() {
  const [tec, solic, gestor] = await Promise.all([
    tokenDe('tecnico3@helpdesk.com'), tokenDe('solicitante@helpdesk.com'), tokenDe('gestor2@helpdesk.com'),
  ]);
  const manutencao = await prisma.sector.findFirstOrThrow({ where: { nome: 'Manutenção' } });
  const pt = await prisma.problemType.findFirstOrThrow({ where: { sectorId: manutencao.id, ativo: true } });
  const base = { descricao: 'Chamado do teste de fumaça do E3.', sectorId: String(manutencao.id), problemTypeId: String(pt.id) };

  console.log('\nLimites da hora informada');
  const a = await abrir(solic, { ...base, local: 'Sala Fumaça E3 A' });
  await req(tec, 'PATCH', `/api/tickets/${a}/assign`);
  await recuar(a, 6 * H, 5 * H); // aberto há 6h, assumido há 5h

  let r = await req(tec, 'PATCH', `/api/tickets/${a}/status`, { status: 'RESOLVIDO', solucao: SOLUCAO, resolvidoEm: new Date(Date.now() - 5.5 * H).toISOString() });
  assert('antes do início do atendimento → 422', r.status === 422 && /anterior a \d\d\/\d\d\/\d{4} \d\d:\d\d/.test(r.body?.error), JSON.stringify(r));
  r = await req(tec, 'PATCH', `/api/tickets/${a}/status`, { status: 'RESOLVIDO', solucao: SOLUCAO, resolvidoEm: new Date(Date.now() + 10 * MIN).toISOString() });
  assert('no futuro → 422', r.status === 422 && /futuro/.test(r.body?.error), JSON.stringify(r));
  r = await req(tec, 'PATCH', `/api/tickets/${a}/status`, { status: 'RESOLVIDO', solucao: SOLUCAO, resolvidoEm: 'ontem' });
  assert('formato inválido → 400', r.status === 400, JSON.stringify(r));
  let t = await prisma.ticket.findUniqueOrThrow({ where: { id: a } });
  assert('recusas mantêm o chamado Em Andamento', t.status === 'EM_ANDAMENTO' && t.resolvidoEm === null);

  console.log('\nResolução com hora recuada');
  const informada = new Date(Date.now() - 4 * H);
  informada.setSeconds(0, 0);
  r = await req(tec, 'PATCH', `/api/tickets/${a}/status`, { status: 'RESOLVIDO', solucao: SOLUCAO, resolvidoEm: informada.toISOString() });
  t = await prisma.ticket.findUniqueOrThrow({ where: { id: a } });
  assert('resolução aceita com a hora informada', r.status === 200 && t.resolvidoEm?.getTime() === informada.getTime(), JSON.stringify(r));
  const hRes = await prisma.ticketHistory.findFirstOrThrow({ where: { ticketId: a, type: 'MUDANCA_STATUS', content: { path: ['to'], equals: 'RESOLVIDO' } } });
  assert('histórico guarda a hora informada e a do registro',
    (hRes.content as any).resolvidoEm === informada.toISOString() && Date.now() - hRes.criadoEm.getTime() < MIN, JSON.stringify(hRes));
  r = await req(solic, 'GET', `/api/tickets/${a}`);
  assert('detalhe devolve resolvidoEm', r.status === 200 && r.body?.resolvidoEm === informada.toISOString(), JSON.stringify(r.body?.resolvidoEm));

  console.log('\nTMA');
  const [linha] = await prisma.$queryRaw<{ resolvido_em: Date }[]>`
    SELECT MIN(COALESCE((("content"->>'resolvidoEm')::timestamptz AT TIME ZONE 'UTC'), "criadoEm")) AS resolvido_em
    FROM "TicketHistory" WHERE "ticketId" = ${a} AND "type" = 'MUDANCA_STATUS' AND "content"->>'to' = 'RESOLVIDO'`;
  assert('a resolução do TMA é a hora informada', linha.resolvido_em.getTime() === informada.getTime(), String(linha.resolvido_em));
  const [antigo] = await prisma.$queryRaw<{ n: number }[]>`
    SELECT COUNT(*)::int AS n FROM "TicketHistory"
    WHERE "type" = 'MUDANCA_STATUS' AND "content"->>'to' = 'RESOLVIDO' AND NOT ("content" ? 'resolvidoEm')
      AND COALESCE((("content"->>'resolvidoEm')::timestamptz AT TIME ZONE 'UTC'), "criadoEm") <> "criadoEm"`;
  assert('resoluções antigas caem na hora do registro', antigo.n === 0);
  // Aberto há 6h, resolvido (informado) há 4h, sem pendência: 2h.
  const [tma] = await prisma.$queryRaw<{ h: number }[]>`
    SELECT EXTRACT(EPOCH FROM (${informada}::timestamptz AT TIME ZONE 'UTC') - t."criadoEm") / 3600.0 AS h FROM "Ticket" t WHERE t.id = ${a}`;
  assert('TMA do chamado ≈ 2h', Math.abs(Number(tma.h) - 2) < 0.02, String(tma.h));
  r = await req(gestor, 'GET', '/api/reports/metrics?periodo=30&dimensao=status');
  assert('métricas respondem com o TMA novo', r.status === 200 && typeof r.body?.cards?.tmaHoras === 'number', JSON.stringify(r));

  console.log('\nReabertura');
  r = await req(solic, 'PATCH', `/api/tickets/${a}/close`, { nota: 5 });
  r = await req(solic, 'PATCH', `/api/tickets/${a}/reopen`, { motivo: 'O problema voltou a acontecer hoje.' });
  t = await prisma.ticket.findUniqueOrThrow({ where: { id: a } });
  assert('reabertura limpa resolvidoEm', r.status === 200 && t.status === 'REABERTO' && t.resolvidoEm === null, JSON.stringify(r));
  const hResolucoes = await prisma.ticketHistory.count({ where: { ticketId: a, type: 'MUDANCA_STATUS', content: { path: ['to'], equals: 'RESOLVIDO' } } });
  assert('histórico preserva a resolução anterior', hResolucoes === 1);

  console.log('\nPiso movido pela retomada e hora padrão');
  const b = await abrir(solic, { ...base, local: 'Sala Fumaça E3 B' });
  await req(tec, 'PATCH', `/api/tickets/${b}/assign`);
  await req(tec, 'PATCH', `/api/tickets/${b}/status`, { status: 'AGUARDANDO', mensagem: 'Aguardando peça' });
  await recuar(b, 6 * H, 5 * H);
  await req(tec, 'PATCH', `/api/tickets/${b}/status`, { status: 'EM_ANDAMENTO' });
  const retomada = new Date(Date.now() - H + 30_000); // retomada às hh:mm:30
  await prisma.ticketHistory.updateMany({ where: { ticketId: b, type: 'MUDANCA_STATUS', content: { path: ['to'], equals: 'EM_ANDAMENTO' }, criadoEm: { gt: new Date(Date.now() - MIN) } }, data: { criadoEm: retomada } });
  r = await req(tec, 'PATCH', `/api/tickets/${b}/status`, { status: 'RESOLVIDO', solucao: SOLUCAO, resolvidoEm: new Date(Date.now() - 2 * H).toISOString() });
  assert('antes da retomada de Pendente → 422', r.status === 422, JSON.stringify(r));
  const mesmoMinuto = new Date(retomada); mesmoMinuto.setSeconds(0, 0);
  r = await req(tec, 'PATCH', `/api/tickets/${b}/status`, { status: 'RESOLVIDO', solucao: SOLUCAO, resolvidoEm: mesmoMinuto.toISOString() });
  assert('o minuto do início é aceito', r.status === 200, JSON.stringify(r));

  const c = await abrir(solic, { ...base, local: 'Sala Fumaça E3 C' });
  await req(tec, 'PATCH', `/api/tickets/${c}/assign`);
  const antes = Date.now();
  r = await req(tec, 'PATCH', `/api/tickets/${c}/status`, { status: 'RESOLVIDO', solucao: SOLUCAO });
  t = await prisma.ticket.findUniqueOrThrow({ where: { id: c } });
  assert('sem o campo vale a hora do registro', r.status === 200 && !!t.resolvidoEm && t.resolvidoEm.getTime() >= antes - 1000, JSON.stringify(r));
}

run()
  .catch((e) => { console.error(e); falhas++; })
  .finally(async () => {
    if (criados.length) {
      await prisma.notification.deleteMany({ where: { ticketId: { in: criados } } });
      await prisma.satisfaction.deleteMany({ where: { ticketId: { in: criados } } });
      await prisma.ticketHistory.deleteMany({ where: { ticketId: { in: criados } } });
      await prisma.ticket.deleteMany({ where: { id: { in: criados } } });
    }
    await prisma.$disconnect();
    console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
    process.exit(falhas ? 1 : 0);
  });
