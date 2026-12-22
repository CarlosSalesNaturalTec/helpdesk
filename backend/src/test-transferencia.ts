/**
 * Fumaça da transferência entre Tipos de Ocorrência e Unidades (E5, MEL-04).
 * Requer o banco local com o seed: `npx tsx backend/src/test-transferencia.ts`.
 * Os chamados, usuários e locais criados aqui são apagados ao final.
 */
import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import { ticketRoutes } from './routes/tickets.js';
import { locaisRoutes } from './routes/locais.js';
import { dashboardRoutes } from './routes/dashboard.js';
import { reportsRoutes } from './routes/reports.js';
import { prisma } from './lib/prisma.js';
import { signToken } from './lib/jwt.js';

const fastify = Fastify({ logger: false });
fastify.register(multipart);
fastify.register(ticketRoutes);
fastify.register(locaisRoutes);
fastify.register(dashboardRoutes);
fastify.register(reportsRoutes);

let falhas = 0;
function assert(nome: string, ok: boolean, detalhe: unknown = '') {
  console.log(`  ${ok ? 'Passou ✓' : 'FALHOU ✗'} ${nome}${ok ? '' : ` — ${JSON.stringify(detalhe)}`}`);
  if (!ok) falhas++;
}

const chamados: number[] = [];
const P = 'Fumaça E5';

const usuario = (email: string) => prisma.user.findUniqueOrThrow({ where: { email } });
type Usuario = Awaited<ReturnType<typeof usuario>>;
const token = (u: Usuario, extra: Partial<Usuario> = {}) => {
  const x = { ...u, ...extra };
  return signToken({
    id: x.id, nome: x.nome, email: x.email, role: x.role,
    unidadeId: x.unidadeId, sectorId: x.sectorId, mustChangePassword: false,
  });
};
async function req(tk: string, method: 'GET' | 'PATCH' | 'POST', url: string, payload?: object) {
  const res = await fastify.inject({ method, url, payload, headers: { authorization: `Bearer ${tk}` } });
  return { status: res.statusCode, body: res.json() as any };
}
const ler = (id: number) => prisma.ticket.findUniqueOrThrow({ where: { id } });
const historico = (id: number) => prisma.ticketHistory.findMany({ where: { ticketId: id }, orderBy: { id: 'asc' } });

async function limpar() {
  const ids = (await prisma.ticket.findMany({ where: { descricao: { startsWith: P } }, select: { id: true } })).map((t) => t.id);
  const alvo = { ticketId: { in: [...chamados, ...ids] } };
  await prisma.notification.deleteMany({ where: alvo });
  await prisma.satisfaction.deleteMany({ where: alvo });
  await prisma.ticketHistory.deleteMany({ where: alvo });
  await prisma.ticket.deleteMany({ where: { id: alvo.ticketId } });
  await prisma.local.deleteMany({ where: { nome: { startsWith: P } } });
}

async function run() {
  await limpar();
  const [uSolic, uTec, uTec2, uTecManut, uGestor, uGestorManut, uAdmin] = await Promise.all(
    ['solicitante', 'tecnico', 'tecnico2', 'tecnico3', 'gestor', 'gestor2', 'admin'].map((n) => usuario(`${n}@helpdesk.com`)),
  );
  const [solic, tec, tecSec, tecManut, gestor, gestorManut, admin] =
    [uSolic, uTec, uTec2, uTecManut, uGestor, uGestorManut, uAdmin].map((u) => token(u));
  const central = uSolic.unidadeId;
  const secundaria = uTec2.unidadeId;
  const ti = uTec.sectorId!;
  const manut = uTecManut.sectorId!;
  // Diretores não existem no seed: um token basta para as permissões.
  const diretor = token(uGestor, { role: 'DIRETOR', sectorId: null });
  const diretorSec = token(uTec2, { role: 'DIRETOR', sectorId: null });
  const ptTi = await prisma.problemType.findFirstOrThrow({ where: { sectorId: ti, ativo: true } });
  const ptManut = await prisma.problemType.findFirstOrThrow({ where: { sectorId: manut, ativo: true } });
  const local = await prisma.local.create({ data: { nome: `${P} Recepção`, unidadeId: central } });
  const localSec = await prisma.local.create({ data: { nome: `${P} Recepção`, unidadeId: secundaria } });

  const abrir = async (extra: object = {}) => {
    const t = await prisma.ticket.create({
      data: {
        titulo: `${ptTi.nome} — ${local.nome}`, descricao: `${P}: chamado do teste`, local: local.nome, localId: local.id,
        urgencia: 'ALTA', solicitanteId: uSolic.id, unidadeId: central, sectorId: ti, problemTypeId: ptTi.id, ...extra,
      },
    });
    chamados.push(t.id);
    await prisma.ticketHistory.create({
      data: { ticketId: t.id, type: 'ABERTURA', authorId: t.solicitanteId, criadoEm: t.criadoEm, content: { sectorId: ti, problemTypeId: ptTi.id } },
    });
    return t;
  };
  const paraSec = { unidadeId: secundaria, sectorId: ti, problemTypeId: ptTi.id };
  const paraManut = { unidadeId: central, sectorId: manut, problemTypeId: ptManut.id };
  const transferir = (tk: string, id: number, corpo: object) => req(tk, 'PATCH', `/api/tickets/${id}/transfer`, corpo);
  const naLista = async (tk: string, id: number) =>
    (await req(tk, 'GET', '/api/tickets?limit=500')).body.data.some((t: any) => t.id === id);
  const total = async (tk: string) => (await req(tk, 'GET', '/api/reports/metrics?periodo=30&dimensao=status')).body.cards.total as number;

  console.log('\nPermissões');
  const emAtendimento = await abrir({ status: 'EM_ANDAMENTO', tecnicoId: uGestor.id });
  assert('Técnico não transfere chamado de colega (403)', (await transferir(tec, emAtendimento.id, paraSec)).status === 403);
  assert('Solicitante autor não transfere (403)', (await transferir(solic, emAtendimento.id, paraSec)).status === 403);
  assert('Gestor de outra área não vê (404)', (await transferir(gestorManut, emAtendimento.id, paraSec)).status === 404);
  assert('Técnico de outra Unidade não vê (404)', (await transferir(tecSec, emAtendimento.id, paraSec)).status === 404);
  assert('Diretor de outra Unidade não vê (404)', (await transferir(diretorSec, emAtendimento.id, paraSec)).status === 404);
  const deTecParaManut = await abrir({ solicitanteId: uTec.id, sectorId: manut, problemTypeId: ptManut.id });
  assert('Técnico autor fora do escopo não transfere (403)', (await transferir(tec, deTecParaManut.id, paraSec)).status === 403);
  assert('destinos exigem o mesmo direito (403 e 404)',
    (await req(solic, 'GET', `/api/tickets/${emAtendimento.id}/transfer-destinos`)).status === 403 &&
    (await req(gestorManut, 'GET', `/api/tickets/${emAtendimento.id}/transfer-destinos`)).status === 404);
  const destinos = await req(gestor, 'GET', `/api/tickets/${emAtendimento.id}/transfer-destinos`);
  assert('destinos trazem só ids das combinações com equipe',
    destinos.status === 200 &&
    destinos.body.some((d: any) => d.unidadeId === secundaria && d.sectorId === ti) &&
    !destinos.body.some((d: any) => d.unidadeId === secundaria && d.sectorId === manut) &&
    destinos.body.every((d: any) => Object.keys(d).sort().join() === 'sectorId,unidadeId'), destinos.body);

  console.log('\nValidações');
  const v = await abrir();
  const recusas: Array<[string, object]> = [
    ['mesmo destino', { unidadeId: central, sectorId: ti, problemTypeId: ptTi.id }],
    ['Tipo de Problema de outra área', { ...paraManut, problemTypeId: ptTi.id }],
    ['Unidade inexistente', { ...paraSec, unidadeId: 999999 }],
    ['Tipo de Ocorrência inexistente', { ...paraSec, sectorId: 999999 }],
    ['sem Tipo de Problema', { unidadeId: secundaria, sectorId: ti }],
    ['observação longa demais', { ...paraSec, observacao: 'x'.repeat(501) }],
  ];
  for (const [nome, corpo] of recusas) {
    const r = await transferir(gestor, v.id, corpo);
    assert(`${nome} (400)`, r.status === 400 && typeof r.body.error === 'string', r);
  }
  for (const status of ['RESOLVIDO', 'FECHADO'] as const) {
    const t = await abrir({ status, tecnicoId: uTec.id });
    assert(`${status} não é transferido (422)`, (await transferir(diretor, t.id, paraSec)).status === 422);
  }
  assert('chamado recusado não muda', (await ler(v.id)).sectorId === ti && (await historico(v.id)).length === 1);
  assert('/status não aceita voltar a ABERTO', (await req(gestor, 'PATCH', `/api/tickets/${emAtendimento.id}/status`, { status: 'ABERTO' })).status === 400);

  console.log('\nTransferência para outra Unidade e isolamento');
  const c = await abrir({ status: 'AGUARDANDO', tecnicoId: uTec.id, pendenciaMotivo: 'Aguardando peça' });
  const antes = { gestor: await total(gestor), diretor: await total(diretor), sec: await total(diretorSec) };
  const dash = async (tk: string) => JSON.stringify((await req(tk, 'GET', '/api/dashboard')).body);
  const [dashA, dashB] = [await dash(diretor), await dash(diretorSec)];
  let r = await transferir(tec, c.id, { ...paraSec, observacao: '  Equipamento é da outra unidade  ' });
  assert('Técnico responsável transfere e perde o acesso', r.status === 200 && r.body.visivel === false && r.body.status === 'ABERTO', r);
  let t = await ler(c.id);
  assert('chamado na fila do destino, sem técnico nem pendência',
    t.unidadeId === secundaria && t.sectorId === ti && t.status === 'ABERTO' && t.tecnicoId === null && t.pendenciaMotivo === null, { ...t, numero: '' });
  assert('urgência preservada', t.urgencia === 'ALTA');
  for (const [nome, tk] of [['Técnico', tec], ['Gestor', gestor], ['Diretor', diretor]] as const) {
    const s = [
      (await req(tk, 'GET', `/api/tickets/${c.id}`)).status,
      (await req(tk, 'GET', `/api/tickets/${c.id}/history`)).status,
      (await req(tk, 'POST', `/api/tickets/${c.id}/messages`, { content: 'oi' })).status,
      (await transferir(tk, c.id, paraManut)).status,
    ];
    assert(`${nome} da origem recebe 404 em tudo e perde a listagem`, s.every((x) => x === 404) && !(await naLista(tk, c.id)), s);
  }
  assert('Técnico e Diretor do destino veem na listagem', (await naLista(tecSec, c.id)) && (await naLista(diretorSec, c.id)));
  assert('Técnico de outra área continua sem ver', (await req(tecManut, 'GET', `/api/tickets/${c.id}`)).status === 404);
  assert('relatórios: sai da origem e entra no destino',
    (await total(gestor)) === antes.gestor - 1 && (await total(diretor)) === antes.diretor - 1 && (await total(diretorSec)) === antes.sec + 1);
  assert('dashboard muda nas duas Unidades', dashA !== (await dash(diretor)) && dashB !== (await dash(diretorSec)));
  assert('Solicitante continua vendo e envia mensagem',
    (await req(solic, 'GET', `/api/tickets/${c.id}`)).status === 200 &&
    (await req(solic, 'POST', `/api/tickets/${c.id}/messages`, { content: 'Ainda preciso.' })).status === 201);

  console.log('\nHistórico');
  const h = await historico(c.id);
  const ev = h.find((x) => x.type === 'REATRIBUICAO')!.content as any;
  assert('evento com de, para, autor, técnico anterior e observação',
    ev.transferencia === true && ev.de.unidadeId === central && ev.de.problemTypeNome === ptTi.nome &&
    ev.para.unidadeId === secundaria && !!ev.para.unidadeNome && !!ev.para.sectorNome &&
    ev.transferidoPor === uTec.nome && ev.tecnicoAnterior === uTec.nome && ev.observacao === 'Equipamento é da outra unidade', ev);
  const mud = h.filter((x) => x.type === 'MUDANCA_STATUS');
  assert('mudança de status Pendente → Aberto', mud.length === 1 && (mud[0].content as any).from === 'AGUARDANDO' && (mud[0].content as any).to === 'ABERTO', mud);

  console.log('\nNotificações');
  const avisos = await prisma.notification.findMany({ where: { ticketId: c.id, type: 'TRANSFERENCIA' } });
  assert('Solicitante e equipe do destino, sem quem transferiu', avisos.some((a) => a.userId === uSolic.id) && avisos.some((a) => a.userId === uTec2.id) && !avisos.some((a) => a.userId === uTec.id), avisos);
  const equipeDestino = await prisma.user.findMany({ where: { ativo: true, unidadeId: secundaria, sectorId: ti, role: { in: ['TECNICO', 'GESTOR'] } } });
  assert('ninguém além deles', avisos.length === equipeDestino.length + 1, avisos.length);

  console.log('\nLocal');
  assert('vínculo e Unidade do local preservados', t.localId === local.id && t.localUnidadeId === central);
  r = await req(tecSec, 'GET', `/api/tickets/${c.id}`);
  assert('detalhe informa a Unidade do local', r.body.localUnidade?.id === central && !!r.body.localUnidade?.nome, r.body.localUnidade);
  r = await req(solic, 'PATCH', `/api/tickets/${c.id}/local`, { localId: localSec.id });
  assert('local da Unidade de destino é recusado (400)', r.status === 400, r);
  r = await req(solic, 'PATCH', `/api/tickets/${c.id}/local`, { local: `${P} Copa` });
  assert('Solicitante corrige para "Outro"', r.status === 200 && r.body.localId === null, r);
  const outros = async (unidadeId: number) =>
    (await req(admin, 'GET', `/api/locais/outros?unidadeId=${unidadeId}`)).body.some((o: any) => o.texto === `${P} Copa`);
  assert('"Outro" aparece na Unidade do local, não na do chamado', (await outros(central)) && !(await outros(secundaria)));
  await req(admin, 'POST', '/api/locais', { nome: `${P} Copa`, unidadeId: secundaria });
  assert('cadastro homônimo no destino não captura o chamado', (await ler(c.id)).localId === null);
  r = await req(gestor, 'POST', '/api/locais', { nome: `${P} Copa` });
  assert('cadastro na Unidade do local vincula', r.body.chamadosVinculados === 1 && (await ler(c.id)).localId === r.body.id, r);

  console.log('\nAtendimento no destino e volta');
  assert('Técnico do destino assume', (await req(tecSec, 'PATCH', `/api/tickets/${c.id}/assign`)).status === 200);
  r = await transferir(admin, c.id, paraManut);
  t = await ler(c.id);
  assert('Admin transfere de volta, para outra área, e segue vendo', r.status === 200 && r.body.visivel === true && t.unidadeId === central && t.sectorId === manut, r);
  assert('de volta à Unidade do local, a coluna zera e o vínculo fica', t.localUnidadeId === null && t.localId !== null);
  assert('título recomposto com o novo Tipo de Problema', t.titulo === `${ptManut.nome} — ${P} Copa`, t.titulo);
  assert('Técnico anterior é avisado', (await prisma.notification.count({ where: { ticketId: c.id, type: 'TRANSFERENCIA', userId: uTec2.id, message: { contains: 'responsabilidade' } } })) === 1);

  console.log('\nFila e atores');
  r = await transferir(tec, v.id, paraManut);
  assert('Técnico transfere da fila sem assumir', r.status === 200, r);
  assert('sem mudança de status, só o evento de transferência', (await historico(v.id)).map((x) => x.type).join() === 'ABERTURA,REATRIBUICAO');
  const re = await abrir({ status: 'REABERTO', tecnicoId: uGestor.id });
  assert('Diretor transfere Reaberto na própria Unidade e segue vendo', (r = await transferir(diretor, re.id, paraManut)).status === 200 && r.body.visivel === true, r);
  assert('Reaberto vira Aberto sem técnico', (await ler(re.id)).status === 'ABERTO' && (await ler(re.id)).tecnicoId === null);
  assert('Gestor transfere chamado do seu escopo', (await transferir(gestor, emAtendimento.id, paraSec)).status === 200);

  console.log('\nConcorrência e TMA');
  const conc = await abrir();
  const dupla = (await Promise.all([transferir(gestor, conc.id, paraSec), transferir(diretor, conc.id, paraManut)])).map((x) => x.status);
  const eventos = (await historico(conc.id)).filter((x) => x.type === 'REATRIBUICAO').length;
  assert('duas transferências simultâneas: só uma vale', dupla.filter((s) => s === 200).length === 1 && eventos === 1, { dupla, eventos });

  // Aberto há 10 h, Pendente das -8 h às -6 h (quando é transferido), resolvido às -2 h: 8 h − 2 h = 6 h.
  const secTma = await prisma.sector.create({ data: { nome: `${P} setor TMA` } });
  try {
    const hora = (n: number) => new Date(Date.now() - n * 3600_000);
    const tma = await abrir({ criadoEm: hora(10), sectorId: secTma.id, problemTypeId: null, status: 'RESOLVIDO' });
    for (const [from, to, n] of [['ABERTO', 'EM_ANDAMENTO', 9], ['EM_ANDAMENTO', 'AGUARDANDO', 8], ['AGUARDANDO', 'ABERTO', 6], ['ABERTO', 'EM_ANDAMENTO', 3], ['EM_ANDAMENTO', 'RESOLVIDO', 2]] as const) {
      await prisma.ticketHistory.create({ data: { ticketId: tma.id, type: 'MUDANCA_STATUS', authorId: uTec.id, criadoEm: hora(n), content: { from, to } } });
    }
    r = await req(admin, 'GET', `/api/reports/metrics?periodo=30&dimensao=status&sectorId=${secTma.id}`);
    const valor = Number(r.body.cards?.tmaHoras ?? r.body.cards?.tma);
    assert('TMA desconta a pendência só até a transferência (6 h)', Math.abs(valor - 6) < 0.1, r.body.cards);
  } finally {
    await limpar();
    await prisma.sector.delete({ where: { id: secTma.id } });
  }
}

run()
  .catch((err) => { console.error(err); falhas++; })
  .finally(async () => {
    await limpar().catch(console.error);
    console.log(falhas === 0 ? '\nTodos os cenários passaram.\n' : `\n${falhas} cenário(s) falharam.\n`);
    process.exitCode = falhas === 0 ? 0 : 1;
    await prisma.$disconnect();
    await fastify.close();
  });
