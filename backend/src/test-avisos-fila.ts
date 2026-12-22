/**
 * Fumaça dos avisos de chamado na fila: in-app, e-mail e WhatsApp (E7, MEL-12).
 * Requer o banco local com o seed: `npx tsx backend/src/test-avisos-fila.ts`.
 * A Z-API é um servidor falso local; nada sai para a rede. O que for criado aqui é apagado ao final.
 */
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import { ticketRoutes } from './routes/tickets.js';
import { notificationRoutes } from './routes/notifications.js';
import { EmailService } from './services/email.js';
import { telefoneWhatsApp } from './services/whatsapp.js';
import { prisma } from './lib/prisma.js';
import { signToken } from './lib/jwt.js';

const P = 'Fumaça E7';
let falhas = 0;
function assert(nome: string, ok: boolean, detalhe: unknown = '') {
  console.log(`  ${ok ? 'Passou ✓' : 'FALHOU ✗'} ${nome}${ok ? '' : ` — ${JSON.stringify(detalhe)}`}`);
  if (!ok) falhas++;
}

// Z-API falsa
type Modo = 'ok' | 'desconectada' | 'recusada' | 'erro500' | 'muda';
let modo: Modo = 'ok';
let mensagens: Array<{ phone: string; message: string }> = [];
let cabecalhos: Array<string | undefined> = [];
const zapi = http.createServer((req, res) => {
  cabecalhos.push(req.headers['client-token'] as string | undefined);
  if (modo === 'muda') return; // nunca responde
  const responder = (status: number, corpo: object) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(corpo));
  };
  if (modo === 'erro500') return responder(500, {});
  if (modo === 'recusada') return responder(403, { error: 'x' });
  if (req.url === '/instances/INST/token/TOK/status') return responder(200, { connected: modo === 'ok' });
  let corpo = '';
  req.on('data', (c) => (corpo += c));
  req.on('end', () => {
    if (req.method !== 'POST' || req.url !== '/instances/INST/token/TOK/send-text') return responder(404, {});
    mensagens.push(JSON.parse(corpo));
    responder(200, { zaapId: '1', messageId: '1', id: '1' });
  });
});

// E-mails capturados no lugar do SendGrid
let emails: Array<{ to: string; subject: string; body: string }> = [];
EmailService.send = async (to, subject, body) => {
  emails.push({ to, subject, body });
  return true;
};

const fastify = Fastify({ logger: false });
fastify.register(multipart);
fastify.register(ticketRoutes);
fastify.register(notificationRoutes);

const usuario = (email: string) => prisma.user.findUniqueOrThrow({ where: { email } });
type Usuario = Awaited<ReturnType<typeof usuario>>;
const token = (u: Usuario) =>
  signToken({ id: u.id, nome: u.nome, email: u.email, role: u.role, unidadeId: u.unidadeId, sectorId: u.sectorId, mustChangePassword: false });

async function abrir(u: Usuario, sectorId: number, problemTypeId: number) {
  mensagens = []; emails = []; cabecalhos = [];
  const campos = { local: `${P} sala`, descricao: `${P}: paciente Fulano caiu`, sectorId, problemTypeId };
  const b = 'limite-e7';
  const payload = Object.entries(campos)
    .map(([k, v]) => `--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`).join('') + `--${b}--\r\n`;
  const inicio = Date.now();
  const res = await fastify.inject({
    method: 'POST', url: '/api/tickets', payload,
    headers: { authorization: `Bearer ${token(u)}`, 'content-type': `multipart/form-data; boundary=${b}` },
  });
  return { status: res.statusCode, id: res.json().id as number, ms: Date.now() - inicio };
}
const avisados = async (ticketId: number) =>
  (await prisma.notification.findMany({ where: { ticketId, type: 'NOVO_CHAMADO' } })).map((n) => n.userId).sort((a, b) => a - b);

async function limpar() {
  const ids = (await prisma.ticket.findMany({ where: { descricao: { startsWith: P } }, select: { id: true } })).map((t) => t.id);
  const alvo = { ticketId: { in: ids } };
  await prisma.notification.deleteMany({ where: alvo });
  await prisma.ticketHistory.deleteMany({ where: alvo });
  await prisma.ticket.deleteMany({ where: { id: { in: ids } } });
  await prisma.whatsAppSituacao.deleteMany();
}

async function run() {
  await new Promise<void>((ok) => zapi.listen(0, '127.0.0.1', ok));
  const env = {
    ZAPI_BASE_URL: `http://127.0.0.1:${(zapi.address() as AddressInfo).port}`,
    // Espaço no fim: um segredo gravado com quebra de linha não pode quebrar o envio.
    ZAPI_INSTANCE_ID: 'INST', ZAPI_TOKEN: 'TOK\n', ZAPI_CLIENT_TOKEN: 'CLI',
  };
  Object.assign(process.env, env);

  await limpar();
  const [solic, tec, tecSec, tecManut, gestor, gestorManut, admin] = await Promise.all(
    ['solicitante', 'tecnico', 'tecnico2', 'tecnico3', 'gestor', 'gestor2', 'admin'].map((n) => usuario(`${n}@helpdesk.com`)),
  );
  const originais = [tec, tecSec, tecManut, gestor, gestorManut];
  const fone = (id: number, telefone: string | null) => prisma.user.update({ where: { id }, data: { telefone, avisosWhatsApp: true } });
  const ti = tec.sectorId!, manut = tecManut.sectorId!;
  const ptTi = await prisma.problemType.findFirstOrThrow({ where: { sectorId: ti, ativo: true } });
  const ptManut = await prisma.problemType.findFirstOrThrow({ where: { sectorId: manut, ativo: true } });
  // Outros usuários podem existir no banco local: o esperado sai da mesma regra, calculada à parte.
  const todos = await prisma.user.findMany({ where: { ativo: true } });
  const equipe = (unidadeId: number, sectorId: number, menos: number[] = []) => todos
    .filter((u) => (u.role === 'TECNICO' || u.role === 'GESTOR') && u.unidadeId === unidadeId && u.sectorId === sectorId && !menos.includes(u.id))
    .map((u) => u.id).sort((a, b) => a - b);

  try {
    await fone(tec.id, '71911111111'); await fone(tecSec.id, '71922222222'); await fone(tecManut.id, '7133333333');
    await fone(gestor.id, '71944444444'); await fone(gestorManut.id, '7133333333');

    console.log('\nTelefone');
    assert('formatos', telefoneWhatsApp('71999998888') === '5571999998888' && telefoneWhatsApp('(71) 3333-3333') === '557133333333' &&
      telefoneWhatsApp('5571999998888') === '5571999998888' && telefoneWhatsApp('999') === null && telefoneWhatsApp(null) === null);

    console.log('\nAbertura');
    const a = await abrir(solic, ti, ptTi.id);
    assert('chamado criado (201)', a.status === 201, a);
    assert('in-app só para a equipe da Unidade e da área', String(await avisados(a.id)) === String(equipe(solic.unidadeId, ti)), await avisados(a.id));
    const destinos = emails.map((e) => e.to);
    assert('e-mail à equipe, sem outras áreas ou Unidades, Admin ou autor',
      destinos.includes(tec.email) && destinos.includes(gestor.email) &&
      ![tecSec, tecManut, gestorManut, admin, solic].some((u) => destinos.includes(u.email)), destinos);
    const fones = mensagens.map((m) => m.phone);
    assert('WhatsApp ao Técnico e ao Gestor', fones.includes('5571911111111') && fones.includes('5571944444444') &&
      !fones.includes('5571922222222') && !fones.includes('557133333333'), fones);
    assert('Client-Token enviado', cabecalhos.length > 0 && cabecalhos.every((c) => c === 'CLI'), cabecalhos);
    const textos = [...mensagens.map((m) => m.message), ...emails.map((e) => e.body)];
    assert('traz link e local, sem a descrição',
      textos.every((t) => t.includes(`/chamados/${a.id}`) && t.includes(`${P} sala`) && !t.includes('paciente')), textos[0]);

    const b = await abrir(tec, ti, ptTi.id);
    assert('Técnico autor não é avisado, o Gestor é',
      String(await avisados(b.id)) === String(equipe(tec.unidadeId, ti, [tec.id])) && !mensagens.some((m) => m.phone === '5571911111111'));
    await abrir(solic, manut, ptManut.id);
    assert('telefone repetido recebe uma mensagem só', mensagens.filter((m) => m.phone === '557133333333').length === 1, mensagens);

    console.log('\nPreferência');
    const pref = async (u: Usuario, method: 'GET' | 'PATCH', payload?: object) => {
      const r = await fastify.inject({ method, url: '/api/notifications/preferencias', payload, headers: { authorization: `Bearer ${token(u)}` } });
      return { status: r.statusCode, body: r.json() };
    };
    const p1 = await pref(tec, 'GET');
    assert('padrão ligado e disponível', p1.body.avisosWhatsApp === true && p1.body.whatsappDisponivel === true && p1.body.telefone === '71911111111', p1);
    assert('não é oferecida ao Solicitante', (await pref(solic, 'GET')).body.whatsappDisponivel === false);
    assert('valor inválido (400)', (await pref(tec, 'PATCH', { avisosWhatsApp: 'x' })).status === 400);
    assert('Técnico desliga', (await pref(tec, 'PATCH', { avisosWhatsApp: false })).body.avisosWhatsApp === false);
    const c = await abrir(solic, ti, ptTi.id);
    assert('desligado: sem WhatsApp, com e-mail e in-app; colega segue recebendo',
      !mensagens.some((m) => m.phone === '5571911111111') && mensagens.some((m) => m.phone === '5571944444444') &&
      emails.some((e) => e.to === tec.email) && (await avisados(c.id)).includes(tec.id));
    await pref(tec, 'PATCH', { avisosWhatsApp: true });

    console.log('\nTransferência');
    mensagens = []; emails = [];
    const t = await fastify.inject({
      method: 'PATCH', url: `/api/tickets/${c.id}/transfer`, headers: { authorization: `Bearer ${token(gestor)}` },
      payload: { unidadeId: tecSec.unidadeId, sectorId: ti, problemTypeId: ptTi.id },
    });
    assert('destino recebe WhatsApp e e-mail com a origem; a origem não',
      t.statusCode === 200 && mensagens.some((m) => m.phone === '5571922222222' && m.message.includes('Transferido de')) &&
      !mensagens.some((m) => ['5571911111111', '5571944444444'].includes(m.phone)) &&
      emails.some((e) => e.to === tecSec.email && e.body.includes('transferido de')), { mensagens, emails });

    console.log('\nAtribuição');
    const atribuir = async (quem: Usuario, para: Usuario, id: number) => {
      mensagens = []; emails = [];
      const inicio = Date.now();
      const r = await fastify.inject({
        method: 'PATCH', url: `/api/tickets/${id}/reassign`, headers: { authorization: `Bearer ${token(quem)}` }, payload: { tecnicoId: para.id },
      });
      return { status: r.statusCode, ms: Date.now() - inicio };
    };
    const x = await abrir(solic, ti, ptTi.id);
    const r1 = await atribuir(gestor, tec, x.id);
    assert('só o Técnico atribuído recebe o WhatsApp, com link e sem a descrição',
      r1.status === 200 && mensagens.length === 1 && mensagens[0].phone === '5571911111111' && mensagens[0].message.includes('atribuído a você') &&
      mensagens[0].message.includes(`/chamados/${x.id}`) && !mensagens[0].message.includes('paciente'), { r1, mensagens });
    assert('o e-mail ao Técnico continua', emails.some((e) => e.to === tec.email));
    const r2 = await atribuir(gestor, gestor, x.id);
    assert('quem atribui a si mesmo não recebe WhatsApp', r2.status === 200 && mensagens.length === 0, { r2, mensagens });
    await pref(tec, 'PATCH', { avisosWhatsApp: false });
    const r3 = await atribuir(gestor, tec, x.id);
    assert('desligado: sem WhatsApp, com e-mail', r3.status === 200 && mensagens.length === 0 && emails.some((e) => e.to === tec.email), r3);
    await pref(tec, 'PATCH', { avisosWhatsApp: true });
    await atribuir(gestor, gestor, x.id);
    modo = 'muda';
    const r4 = await atribuir(gestor, tec, x.id);
    assert('Z-API sem resposta: atribuição concluída em até 6 s', r4.status === 200 && r4.ms < 6000 && emails.some((e) => e.to === tec.email), r4);
    modo = 'ok';

    console.log('\nFalhas da Z-API');
    const alertas = () => emails.filter((e) => e.subject.includes('WhatsApp interrompidos') && e.to === admin.email).length;
    modo = 'desconectada';
    const d = await abrir(solic, ti, ptTi.id);
    assert('desconectada: chamado criado, nada enviado, Admin avisado', d.status === 201 && mensagens.length === 0 && alertas() === 1, { d, n: alertas() });
    await abrir(solic, ti, ptTi.id);
    assert('segundo chamado não repete o alerta', alertas() === 0);
    await prisma.whatsAppSituacao.update({ where: { id: 1 }, data: { alertadoEm: new Date(Date.now() - 25 * 3600_000) } });
    await abrir(solic, ti, ptTi.id);
    assert('alerta repete depois de 24 h', alertas() === 1);
    modo = 'ok';
    await abrir(solic, ti, ptTi.id);
    assert('reconectada: volta a enviar', mensagens.length > 0 && alertas() === 0);
    modo = 'recusada';
    await abrir(solic, ti, ptTi.id);
    assert('nova queda (credencial recusada) alerta outra vez', alertas() === 1 && mensagens.length === 0);
    modo = 'erro500';
    const e = await abrir(solic, ti, ptTi.id);
    assert('erro 5xx: chamado criado, sem alerta', e.status === 201 && alertas() === 0);
    modo = 'muda';
    const m = await abrir(solic, ti, ptTi.id);
    assert('sem resposta: chamado criado em até 6 s', m.status === 201 && m.ms < 6000 && emails.length > 0, m);

    console.log('\nSem configuração');
    modo = 'ok';
    delete process.env.ZAPI_TOKEN;
    const s = await abrir(solic, ti, ptTi.id);
    assert('nenhuma chamada à Z-API; e-mail e in-app seguem',
      s.status === 201 && cabecalhos.length === 0 && emails.length > 0 && (await avisados(s.id)).length > 0);
    assert('preferência não é oferecida', (await pref(tec, 'GET')).body.whatsappDisponivel === false);
  } finally {
    for (const u of originais) {
      await prisma.user.update({ where: { id: u.id }, data: { telefone: u.telefone, avisosWhatsApp: u.avisosWhatsApp } });
    }
    await limpar();
  }
}

run()
  .catch((err) => { console.error(err); falhas++; })
  .finally(async () => {
    zapi.closeAllConnections();
    zapi.close();
    await fastify.close();
    await prisma.$disconnect();
    console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo passou');
    process.exit(falhas ? 1 : 0);
  });
