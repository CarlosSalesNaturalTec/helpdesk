/**
 * Fumaça do cadastro de Locais (E4, MEL-08).
 * Requer o banco local com o seed: `npx tsx backend/src/test-locais.ts`.
 * Os chamados e locais criados aqui são apagados ao final.
 */
import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import { ticketRoutes } from './routes/tickets.js';
import { locaisRoutes } from './routes/locais.js';
import { prisma } from './lib/prisma.js';
import { signToken } from './lib/jwt.js';

const fastify = Fastify({ logger: false });
fastify.register(multipart, { limits: { fileSize: 5 * 1024 * 1024 } });
fastify.register(ticketRoutes);
fastify.register(locaisRoutes);

let falhas = 0;
function assert(nome: string, ok: boolean, detalhe: unknown = '') {
  console.log(`  ${ok ? 'Passou ✓' : 'FALHOU ✗'} ${nome}${ok ? '' : ` — ${JSON.stringify(detalhe)}`}`);
  if (!ok) falhas++;
}

const chamados: number[] = [];
const P = 'Fumaça E4';

async function usuario(email: string) {
  return prisma.user.findUniqueOrThrow({ where: { email } });
}
type Usuario = Awaited<ReturnType<typeof usuario>>;
const token = (u: Usuario, extra: Partial<Usuario> = {}) => {
  const x = { ...u, ...extra };
  return signToken({
    id: x.id, nome: x.nome, email: x.email, role: x.role,
    unidadeId: x.unidadeId, sectorId: x.sectorId, mustChangePassword: false,
  });
};

async function abrir(tk: string, campos: Record<string, string>) {
  const boundary = '----fumaca' + Math.random().toString(16).slice(2);
  const corpo = Object.entries(campos)
    .map(([k, v]) => `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`)
    .join('') + `--${boundary}--\r\n`;
  const res = await fastify.inject({
    method: 'POST', url: '/api/tickets', payload: corpo,
    headers: { authorization: `Bearer ${tk}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
  });
  const body = res.json();
  if (body.id) chamados.push(body.id);
  const t = body.id ? await prisma.ticket.findUniqueOrThrow({ where: { id: body.id } }) : null;
  return { status: res.statusCode, body, t };
}

async function req(tk: string, method: 'GET' | 'PATCH' | 'POST' | 'PUT', url: string, payload?: object) {
  const res = await fastify.inject({ method, url, payload, headers: { authorization: `Bearer ${tk}` } });
  return { status: res.statusCode, body: res.json() as any };
}
const ticket = (id: number) => prisma.ticket.findUniqueOrThrow({ where: { id } });

async function limpar() {
  await prisma.notification.deleteMany({ where: { ticketId: { in: chamados } } });
  await prisma.ticketHistory.deleteMany({ where: { ticketId: { in: chamados } } });
  await prisma.ticket.deleteMany({ where: { id: { in: chamados } } });
  await prisma.local.deleteMany({ where: { nome: { startsWith: P, mode: 'insensitive' } } });
}

async function run() {
  await limpar();
  const [uSolic, uSolic2, uTec, uGestor, uAdmin] = await Promise.all(
    ['solicitante', 'solicitante2', 'tecnico', 'gestor', 'admin'].map((n) => usuario(`${n}@helpdesk.com`)),
  );
  const [solic, solic2, tec, gestor, admin] = [uSolic, uSolic2, uTec, uGestor, uAdmin].map((u) => token(u));
  // Não há Diretor no seed: o token de um Diretor da Unidade Central basta para as permissões.
  const diretor = token(uGestor, { role: 'DIRETOR', sectorId: null });
  const [central, secundaria] = [uSolic.unidadeId, uSolic2.unidadeId];
  const pt = await prisma.problemType.findFirstOrThrow({ where: { sectorId: uTec.sectorId!, ativo: true } });
  const base = { descricao: 'Chamado do teste de fumaça da E4.', sectorId: String(pt.sectorId), problemTypeId: String(pt.id) };

  console.log('\nCadastro e permissões');
  const a = await req(gestor, 'POST', '/api/locais', { nome: `  ${P}   Sala 3 ` });
  assert('Gestor cria, com espaços normalizados', a.status === 201 && a.body.nome === `${P} Sala 3` && a.body.unidadeId === central, a);
  let r = await req(diretor, 'POST', '/api/locais', { nome: `${P} SALA 3` });
  assert('nome repetido, com outra caixa, é recusado (409)', r.status === 409, r);
  const b = await req(admin, 'POST', '/api/locais', { nome: `${P} Sala 3`, unidadeId: secundaria });
  assert('mesmo nome em outra Unidade é aceito', b.status === 201 && b.body.unidadeId === secundaria, b);
  r = await req(diretor, 'PUT', `/api/locais/${b.body.id}`, { nome: `${P} X` });
  assert('Diretor não altera local de outra Unidade (404)', r.status === 404, r);
  r = await req(gestor, 'POST', '/api/locais', { nome: `${P} X`, unidadeId: secundaria });
  assert('Gestor não cria em outra Unidade (404)', r.status === 404, r);
  for (const [nome, tk] of [['Técnico', tec], ['Solicitante', solic]] as const) {
    assert(`${nome} não cria (403)`, (await req(tk, 'POST', '/api/locais', { nome: `${P} X` })).status === 403);
    assert(`${nome} não edita (403)`, (await req(tk, 'PUT', `/api/locais/${a.body.id}`, { ativo: false })).status === 403);
    assert(`${nome} não lista inativos (403)`, (await req(tk, 'GET', '/api/locais?inativos=true')).status === 403);
    assert(`${nome} não lista "Outros" (403)`, (await req(tk, 'GET', '/api/locais/outros')).status === 403);
  }
  assert('nome curto é recusado (400)', (await req(gestor, 'POST', '/api/locais', { nome: ' a ' })).status === 400);
  r = await req(solic, 'GET', `/api/locais?unidadeId=${secundaria}`);
  assert('Solicitante só recebe locais ativos da própria Unidade', r.status === 200 && r.body.length > 0 && r.body.every((l: any) => l.unidadeId === central && l.ativo), r.body);
  r = await req(admin, 'GET', `/api/locais?unidadeId=${secundaria}`);
  assert('Admin consulta outra Unidade', r.body.some((l: any) => l.id === b.body.id) && r.body.every((l: any) => l.unidadeId === secundaria), r.body);

  console.log('\nAbertura');
  const c1 = await abrir(solic, { ...base, localId: String(a.body.id) });
  assert('local da lista: vínculo, texto e título', c1.status === 201 && c1.t?.localId === a.body.id && c1.t?.local === `${P} Sala 3` && c1.t!.titulo === `${pt.nome} — ${P} Sala 3`, c1);
  const c2 = await abrir(solic, { ...base, local: `  ${P.toLowerCase()}  sala 3` });
  assert('texto que coincide vincula com a grafia do cadastro', c2.t?.localId === a.body.id && c2.t?.local === `${P} Sala 3`, c2);
  assert('local de outra Unidade é recusado (400)', (await abrir(solic, { ...base, localId: String(b.body.id) })).status === 400);
  assert('sem local é recusado (400)', (await abrir(solic, base)).status === 400);
  assert('localId e texto juntos são recusados (400)', (await abrir(solic, { ...base, localId: String(a.body.id), local: 'Copa' })).status === 400);
  const o1 = await abrir(solic, { ...base, local: `${P} Copa 100%` });
  const o2 = await abrir(solic, { ...base, local: `${P.toUpperCase()} COPA 100%` });
  const o3 = await abrir(solic, { ...base, local: `${P} Copa 100% nova` });
  const oSec = await abrir(solic2, { ...base, local: `${P} Copa 100%` });
  assert('"Outro" fica sem vínculo', [o1, o2, o3, oSec].every((o) => o.status === 201 && o.t?.localId === null), o1);

  console.log('\n"Outros" e inclusão no cadastro');
  const outros = async (tk = gestor, q = '') => (await req(tk, 'GET', `/api/locais/outros${q}`)).body as any[];
  const achar = (l: any[], t: string) => l.find((o) => o.texto.toLowerCase() === t.toLowerCase());
  assert('lista agrupa sem caixa, com a contagem da Unidade', achar(await outros(), `${P} Copa 100%`)?.chamados === 2, await outros());
  const copa = await req(gestor, 'POST', '/api/locais', { nome: `${P} Copa 100%` });
  assert('incluir vincula os dois chamados da Unidade', copa.status === 201 && copa.body.chamadosVinculados === 2, copa);
  assert('o texto dos chamados não muda', (await ticket(o2.t!.id)).local === `${P.toUpperCase()} COPA 100%` && (await ticket(o2.t!.id)).localId === copa.body.id);
  assert('texto diferente e outra Unidade seguem soltos', (await ticket(o3.t!.id)).localId === null && (await ticket(oSec.t!.id)).localId === null);
  assert('o texto sai dos "Outros"', !achar(await outros(), `${P} Copa 100%`));
  assert('Admin vê os "Outros" da Unidade escolhida', achar(await outros(admin, `?unidadeId=${secundaria}`), `${P} Copa 100%`)?.chamados === 1);

  console.log('\nInativar, reativar e renomear');
  assert('inativa', (await req(gestor, 'PUT', `/api/locais/${a.body.id}`, { ativo: false })).body.ativo === false);
  assert('inativo sai da lista de abertura', !(await req(solic, 'GET', '/api/locais')).body.some((l: any) => l.id === a.body.id));
  assert('gestão vê o inativo', (await req(gestor, 'GET', '/api/locais?inativos=true')).body.some((l: any) => l.id === a.body.id && !l.ativo));
  assert('local inativo é recusado na abertura (400)', (await abrir(solic, { ...base, localId: String(a.body.id) })).status === 400);
  assert('chamado mantém texto e vínculo', (await ticket(c1.t!.id)).local === `${P} Sala 3` && (await ticket(c1.t!.id)).localId === a.body.id);
  const o4 = await abrir(solic, { ...base, local: `${P} sala 3` });
  assert('texto de local inativo entra como "Outro"', o4.t?.localId === null, o4);
  const existente = achar(await outros(), `${P} sala 3`)?.localExistente;
  assert('"Outros" aponta o cadastro inativo', existente?.id === a.body.id && existente?.ativo === false, existente);
  r = await req(gestor, 'POST', '/api/locais', { nome: `${P} sala 3` });
  assert('criar com nome de inativo orienta a reativar (409)', r.status === 409 && /inativo/.test(r.body.error), r);
  r = await req(gestor, 'PUT', `/api/locais/${a.body.id}`, { ativo: true });
  assert('reativar vincula o "Outro" com o nome', r.body.chamadosVinculados === 1 && (await ticket(o4.t!.id)).localId === a.body.id, r);
  r = await req(gestor, 'PUT', `/api/locais/${a.body.id}`, { nome: `${P} Copa 100%` });
  assert('renomear para nome existente é recusado (409)', r.status === 409, r);
  r = await req(gestor, 'PUT', `/api/locais/${a.body.id}`, { nome: `${P} Curativos` });
  const antigo = await ticket(c1.t!.id);
  assert('renomear preserva texto e título dos chamados', r.status === 200 && antigo.local === `${P} Sala 3` && antigo.titulo.endsWith(`${P} Sala 3`) && antigo.localId === a.body.id, antigo);

  console.log('\nCorreção');
  r = await req(gestor, 'PATCH', `/api/tickets/${o3.t!.id}/local`, { localId: a.body.id });
  const eventos = () => prisma.ticketHistory.findMany({ where: { ticketId: o3.t!.id, type: 'EDICAO' } });
  assert('Gestor troca "Outro" pelo cadastro', r.status === 200 && r.body.localId === a.body.id && r.body.titulo === `${pt.nome} — ${P} Curativos`, r);
  const ev = await eventos();
  assert('histórico EDICAO com os textos', ev.length === 1 && (ev[0].content as any).de === `${P} Copa 100% nova` && (ev[0].content as any).para === `${P} Curativos`, ev);
  await req(gestor, 'PATCH', `/api/tickets/${o3.t!.id}/local`, { localId: a.body.id });
  assert('mesmo local não gera evento', (await eventos()).length === 1);
  r = await req(admin, 'PATCH', `/api/tickets/${oSec.t!.id}/local`, { localId: a.body.id });
  assert('Admin: local de Unidade diferente da do chamado é recusado (400)', r.status === 400, r);
  r = await req(admin, 'PATCH', `/api/tickets/${oSec.t!.id}/local`, { localId: b.body.id });
  assert('Admin corrige com local da Unidade do chamado', r.status === 200 && r.body.localId === b.body.id, r);
  r = await req(solic, 'GET', `/api/tickets/${c1.t!.id}`);
  assert('detalhe traz localId e o cargo de quem abriu', r.body.localId === a.body.id && r.body.solicitante.cargo === uSolic.cargo, r.body);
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
