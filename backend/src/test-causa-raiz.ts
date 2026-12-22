/**
 * Fumaça da causa-raiz e do papel timbrado (E6, MEL-10 e MEL-11).
 * Requer o banco local com o seed: `npx tsx backend/src/test-causa-raiz.ts [pasta-dos-pdfs]`.
 * Com a pasta, grava os PDFs gerados para conferência visual. O que é criado aqui é apagado ao
 * final. Os chamados ficam em 2001, num período só deles, para os números serem exatos.
 */
import fs from 'fs';
import path from 'path';
import Fastify from 'fastify';
import { reportsRoutes } from './routes/reports.js';
import { prisma } from './lib/prisma.js';
import { signToken } from './lib/jwt.js';

const fastify = Fastify({ logger: false });
fastify.register(reportsRoutes);

let falhas = 0;
function assert(nome: string, ok: boolean, detalhe: unknown = '') {
  console.log(`  ${ok ? 'Passou ✓' : 'FALHOU ✗'} ${nome}${ok ? '' : ` — ${JSON.stringify(detalhe)}`}`);
  if (!ok) falhas++;
}

const P = 'Fumaça E6';
const PERIODO = 'periodo=custom&dataInicio=2001-01-01&dataFim=2001-12-31';
const PASTA = process.argv[2];

async function limpar() {
  await prisma.ticket.deleteMany({ where: { descricao: { startsWith: P } } });
  await prisma.user.deleteMany({ where: { email: { endsWith: '@fumaca-e6.test' } } });
  await prisma.local.deleteMany({ where: { nome: { startsWith: P } } });
  await prisma.problemType.deleteMany({ where: { nome: { startsWith: P } } });
}

async function run() {
  await limpar();
  const usuario = (n: string) => prisma.user.findUniqueOrThrow({ where: { email: `${n}@helpdesk.com` } });
  const [uAdmin, uGestor, uGestorManut, uSec] = await Promise.all(['admin', 'gestor', 'gestor2', 'solicitante2'].map(usuario));
  const tk = (u: typeof uAdmin, extra: Partial<typeof uAdmin> = {}) => {
    const x = { ...u, ...extra };
    return signToken({ id: x.id, nome: x.nome, email: x.email, role: x.role, unidadeId: x.unidadeId, sectorId: x.sectorId, mustChangePassword: false });
  };
  const [admin, gestor] = [tk(uAdmin), tk(uGestor)];
  const diretor = tk(uGestor, { role: 'DIRETOR', sectorId: null });
  const [A, B] = [uGestor.unidadeId, uSec.unidadeId];
  const [ti, manut] = [uGestor.sectorId!, uGestorManut.sectorId!];
  const nomeA = (await prisma.unidade.findUniqueOrThrow({ where: { id: A } })).nome;

  const pessoa = (n: number, nome: string, cargo: string | null, unidadeId = A) => prisma.user.create({
    data: { nome, cargo, unidadeId, email: `p${n}@fumaca-e6.test`, senhaHash: 'x', role: 'SOLICITANTE' },
  });
  const [ana1, ana2, caio, dora] = await Promise.all([
    pessoa(1, `${P} Ana`, 'Enfermeira Z'), pessoa(2, `${P} Ana`, 'ENFERMEIRA Z'), pessoa(3, `${P} Caio`, null), pessoa(4, `${P} Dora`, 'Médica Z', B),
  ]);
  const local = (nome: string, unidadeId: number, ativo = true) => prisma.local.create({ data: { nome: `${P} ${nome}`, unidadeId, ativo } });
  const [recA, recB, velho] = [await local('Recepção', A), await local('Recepção', B), await local('Arquivo', A, false)];
  const tipo = (nome: string, sectorId: number) => prisma.problemType.create({ data: { nome: `${P} ${nome}`, slaMinutes: 60, sectorId } });
  const tiposTi: { id: number }[] = [];
  for (let i = 1; i <= 10; i++) tiposTi.push(await tipo(`Tipo ${String(i).padStart(2, '0')}`, ti));
  const [outroTi, outroManut] = [await tipo('Repetido', ti), await tipo('Repetido', manut)];

  const abrir = (qtd: number, d: { quem: { id: number }; unidadeId?: number; sectorId?: number; tipo?: { id: number } | null; localId?: number; local?: string | null; localUnidadeId?: number }) =>
    prisma.ticket.createMany({
      data: Array.from({ length: qtd }, () => ({
        titulo: P, descricao: P, criadoEm: new Date('2001-06-15T12:00:00Z'), solicitanteId: d.quem.id,
        unidadeId: d.unidadeId ?? A, sectorId: d.sectorId ?? ti, problemTypeId: d.tipo === null ? null : (d.tipo ?? tiposTi[0]).id,
        local: d.local ?? null, localId: d.localId, localUnidadeId: d.localUnidadeId,
      })),
    });
  const causa = async (t: string, q = '') => {
    const res = await fastify.inject({ method: 'GET', url: `/api/reports/causa-raiz?${PERIODO}${q}`, headers: { authorization: `Bearer ${t}` } });
    return { status: res.statusCode, body: res.json() as any };
  };
  const achar = (lista: any, nome: string) => lista.itens.filter((i: any) => i.nome === `${P} ${nome}`);

  console.log('\nVazio e acesso');
  let r = await causa(admin);
  assert('período sem chamados não é erro', r.status === 200 && r.body.total === 0 && r.body.locais.itens.length === 0 && r.body.matriz.valores.length === 0, r);
  assert('Técnico não acessa (403)', (await causa(tk(uGestor, { role: 'TECNICO' }))).status === 403);
  assert('Solicitante não acessa (403)', (await causa(tk(uGestor, { role: 'SOLICITANTE' }))).status === 403);
  const semDatas = await fastify.inject({ method: 'GET', url: '/api/reports/causa-raiz?periodo=custom', headers: { authorization: `Bearer ${admin}` } });
  assert('período personalizado sem datas é recusado (400)', semDatas.statusCode === 400);

  await abrir(5, { quem: ana1, localId: recA.id, local: `${P} Recepção antiga` }); // texto de antes de renomear
  await abrir(2, { quem: ana2, localId: recA.id, local: `${P} Recepção` });
  await abrir(3, { quem: dora, localId: recB.id, local: `${P} Recepção`, unidadeId: B });
  await abrir(1, { quem: caio, local: `${P} Copa nova` });
  await abrir(1, { quem: caio, local: `${P} COPA nova` });
  await abrir(1, { quem: caio, localId: velho.id, local: `${P} Arquivo` });
  await abrir(1, { quem: caio, local: `${P} arquivo` }); // "Outro" com o nome de um local desativado
  await abrir(4, { quem: caio, local: null });
  await abrir(2, { quem: caio, sectorId: manut, tipo: outroManut, localId: recA.id, local: `${P} Recepção` });
  await abrir(1, { quem: ana1, unidadeId: B, localUnidadeId: A, localId: recA.id, local: `${P} Recepção` }); // transferido

  console.log('\nLocais');
  const adm = (await causa(admin)).body;
  const recs = achar(adm.locais, 'Recepção');
  assert('mesmo nome em Unidades diferentes são duas linhas, com a Unidade', recs.length === 2 && recs.every((l: any) => l.unidade), recs);
  assert('renomeado conta na mesma linha, com o nome atual; transferido conta na Unidade do local', recs.find((l: any) => l.unidade === nomeA)?.total === 10, recs);
  assert('"Outro" agrupa sem diferença de caixa e é marcado', adm.locais.itens.some((l: any) => /copa nova/i.test(l.nome) && l.total === 2 && !l.cadastrado), adm.locais);
  assert('"Outro" com o nome de local desativado soma-se a ele', achar(adm.locais, 'Arquivo')[0]?.total === 2 && achar(adm.locais, 'Arquivo')[0].cadastrado && achar(adm.locais, 'arquivo').length === 0, adm.locais);
  assert('chamados sem local são contados à parte', adm.semLocal === 4, adm.semLocal);
  const soma = (l: any[]) => l.reduce((a, i) => a + i.total, 0);
  assert('ranking + sem local fecha com o total', adm.total === 21 && soma(adm.locais.itens) + adm.semLocal === 21, adm.total);

  console.log('\nSolicitantes e funções');
  assert('homônimos ficam em linhas separadas', achar(adm.solicitantes, 'Ana').map((s: any) => s.total).join() === '6,2', adm.solicitantes);
  const enf = adm.funcoes.itens.find((f: any) => /enfermeira z/i.test(f.nome));
  assert('função agrupa sem diferença de caixa e conta pessoas', enf?.total === 8 && enf.pessoas === 2, adm.funcoes);
  assert('autores sem função são contados à parte', adm.semFuncao === 10 && soma(adm.funcoes.itens) + adm.semFuncao === adm.total, adm.semFuncao);

  console.log('\nEscopo');
  const ges = (await causa(gestor, `&unidadeId=${B}&sectorId=${manut}`)).body;
  assert('Gestor fica na sua Unidade e área, mesmo pedindo outras', ges.total === 15 && ges.solicitantes.itens.every((s: any) => !s.nome.includes('Dora')), ges);
  assert('Unidade do filtro não é repetida nas linhas', ges.locais.itens.every((l: any) => l.unidade === null), ges.locais);
  assert('Diretor vê todas as áreas da Unidade', (await causa(diretor, `&unidadeId=${B}`)).body.total === 17);
  assert('Diretor estreita a uma área', (await causa(diretor, `&sectorId=${manut}`)).body.total === 2);
  const admB = (await causa(admin, `&unidadeId=${B}`)).body;
  assert('transferido conta no destino, com a Unidade do local', admB.total === 4 && achar(admB.locais, 'Recepção').some((l: any) => l.unidade === nomeA && l.total === 1), admB.locais);
  const cartoes = await fastify.inject({ method: 'GET', url: `/api/reports/metrics?${PERIODO}&dimensao=status`, headers: { authorization: `Bearer ${gestor}` } });
  assert('total igual ao do cartão', (cartoes.json() as any).cards.total === ges.total);

  console.log('\nMatriz e cortes');
  await abrir(1, { quem: ana1, tipo: outroTi, localId: recA.id, local: `${P} Recepção` });
  let m = (await causa(diretor)).body;
  const repetidos = m.matriz.tipos.filter((t: any) => t.nome === `${P} Repetido`);
  assert('tipos de mesmo nome são colunas distintas, com o Tipo de Ocorrência', repetidos.length === 2 && repetidos.every((t: any) => t.sector), m.matriz.tipos);
  assert('sem excesso de tipos não há coluna "Outros tipos"', !m.matriz.tipos.some((t: any) => t.nome === 'Outros tipos'));
  for (const t of tiposTi.slice(1)) await abrir(1, { quem: ana1, tipo: t, localId: recA.id, local: `${P} Recepção` });
  await abrir(1, { quem: ana1, tipo: null, localId: recA.id, local: `${P} Recepção` });
  for (let i = 1; i <= 12; i++) await abrir(1, { quem: ana1, local: `${P} Sala ${i}` });
  m = (await causa(diretor)).body;
  assert('10 locais, com o total de itens', m.locais.itens.length === 10 && m.locais.totalItens === 15, m.locais);
  assert('8 tipos + "Outros tipos"', m.matriz.tipos.length === 9 && m.matriz.tipos[8].nome === 'Outros tipos', m.matriz.tipos);
  assert('cada linha fecha com o total do local', m.matriz.valores.length === 10 && m.matriz.valores.every((v: number[], i: number) => v.length === 9 && v.reduce((a, b) => a + b, 0) === m.locais.itens[i].total), m.matriz.valores);

  console.log('\nPDF');
  for (let i = 0; i < 60; i++) await abrir(1, { quem: ana1, tipo: tiposTi[i % 10], local: `${P} Sala ${i}` });
  // PNG 1×1 esticado pelo PDFKit como um gráfico quadrado: mais alto que o espaço que sobra.
  const chartImage = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const pdf = async (nome: string, timbrado: string | undefined, dataInicio = '2001-01-01') => {
    if (timbrado === undefined) delete process.env.LETTERHEAD_PATH;
    else process.env.LETTERHEAD_PATH = timbrado;
    const res = await fastify.inject({
      method: 'POST', url: '/api/reports/pdf', headers: { authorization: `Bearer ${diretor}` },
      payload: { periodo: 'custom', dataInicio, dataFim: '2001-12-31', chartImage },
    });
    if (PASTA) fs.writeFileSync(path.join(PASTA, `${nome}.pdf`), res.rawPayload);
    const bruto = res.rawPayload.toString('latin1');
    return {
      ok: res.statusCode === 200 && bruto.startsWith('%PDF') && bruto.trimEnd().endsWith('%%EOF'),
      paginas: (bruto.match(/\/Type \/Page\b/g) ?? []).length,
      jpegs: (bruto.match(/\/DCTDecode/g) ?? []).length,
    };
  };
  const padrao = await pdf('padrao', undefined);
  const comTimbrado = await pdf('timbrado', 'timbrado-isetes.jpg');
  assert('sem timbrado: layout padrão', padrao.ok && padrao.jpegs === 0, padrao);
  assert('com timbrado: imagem embutida uma única vez em várias páginas', comTimbrado.ok && comTimbrado.jpegs === 1 && comTimbrado.paginas > 2, comTimbrado);
  const vazio = await pdf('vazio', '');
  assert('variável vazia equivale a ausente', vazio.ok && vazio.jpegs === 0 && vazio.paginas === padrao.paginas, vazio);
  const ausente = await pdf('ausente', 'nao-existe.jpg');
  assert('arquivo ausente não impede o PDF', ausente.ok && ausente.jpegs === 0 && ausente.paginas === padrao.paginas, ausente);
  const invalido = await pdf('invalido', path.join(__dirname, 'test-causa-raiz.ts'));
  assert('arquivo que não é imagem não impede o PDF', invalido.ok && invalido.paginas === padrao.paginas, invalido);
  const semDados = await pdf('timbrado-sem-dados', 'timbrado-isetes.jpg', '2001-12-30');
  assert('sem dados, com timbrado: uma página', semDados.ok && semDados.paginas === 1, semDados);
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
