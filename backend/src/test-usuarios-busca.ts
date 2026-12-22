/**
 * Fumaça do cargo e da busca de usuários (E4, MEL-07 e MEL-09).
 * Requer o banco local com o seed: `npx tsx backend/src/test-usuarios-busca.ts`.
 * Os usuários criados aqui são apagados ao final.
 */
import Fastify from 'fastify';
import { usuarioRoutes } from './routes/usuarios.js';
import { prisma } from './lib/prisma.js';
import { signToken } from './lib/jwt.js';

const fastify = Fastify({ logger: false });
fastify.register(usuarioRoutes);

let falhas = 0;
function assert(nome: string, ok: boolean, detalhe: unknown = '') {
  console.log(`  ${ok ? 'Passou ✓' : 'FALHOU ✗'} ${nome}${ok ? '' : ` — ${JSON.stringify(detalhe)}`}`);
  if (!ok) falhas++;
}

const DOMINIO = '@fumaca-e4.test';
const limpar = () => prisma.user.deleteMany({ where: { email: { endsWith: DOMINIO } } });

async function req(tk: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) {
  const res = await fastify.inject({ method, url, payload, headers: { authorization: `Bearer ${tk}` } });
  return { status: res.statusCode, body: res.json() as any };
}

async function run() {
  await limpar();
  const porEmail = (n: string) => prisma.user.findUniqueOrThrow({ where: { email: `${n}@helpdesk.com` } });
  const [uAdmin, uGestor, uTec, uSec] = await Promise.all(['admin', 'gestor', 'tecnico', 'solicitante2'].map(porEmail));
  const tk = (u: typeof uAdmin, extra: Partial<typeof uAdmin> = {}) => {
    const x = { ...u, ...extra };
    return signToken({ id: x.id, nome: x.nome, email: x.email, role: x.role, unidadeId: x.unidadeId, sectorId: x.sectorId, mustChangePassword: false });
  };
  const [admin, gestor, tec] = [tk(uAdmin), tk(uGestor), tk(uTec)];
  const diretor = tk(uGestor, { role: 'DIRETOR', sectorId: null });
  const manutencao = await prisma.sector.findFirstOrThrow({ where: { nome: 'Manutenção' } });

  let n = 0;
  const dados = (nome: string, extra: object = {}) => ({
    nome, cpf: `987.654.${String(++n).padStart(3, '0')}-00`, telefone: '71999990000',
    email: `u${n}${DOMINIO}`, role: 'SOLICITANTE', unidadeId: uGestor.unidadeId, senha: 'user123', ...extra,
  });
  const criar = (t: string, nome: string, extra: object = {}) => req(t, 'POST', '/api/usuarios', dados(nome, extra));
  const listar = async (t: string, q: string) => (await req(t, 'GET', `/api/usuarios?${q}`)).body;
  const nomes = (b: any) => b.itens.map((u: any) => u.nome);

  console.log('\nCargo');
  const ana = await criar(gestor, 'Zfuma Ana Silva', { cargo: 'Fisio  Fumaça ' });
  assert('Gestor informa o cargo, com espaços normalizados', ana.status === 201 && ana.body.cargo === 'Fisio Fumaça', ana);
  const bia = await criar(admin, 'Zfuma Bia', { cargo: 'fisio fumaça', unidadeId: uSec.unidadeId });
  assert('grafia existente é reaproveitada entre Unidades', bia.body.cargo === 'Fisio Fumaça', bia);
  const caio = await criar(gestor, 'Zfuma Caio');
  assert('cargo é opcional', caio.status === 201 && caio.body.cargo === null, caio);
  assert('cargo acima de 60 caracteres é recusado (400)', (await criar(gestor, 'Zfuma X', { cargo: 'x'.repeat(61) })).status === 400);
  const editar = (t: string, u: any, extra: object) => req(t, 'PUT', `/api/usuarios/${u.id}`, {
    nome: u.nome, cpf: u.cpf, telefone: u.telefone, email: u.email, role: u.role, unidadeId: u.unidadeId, sectorId: u.sectorId, ...extra,
  });
  assert('edição sem o campo não apaga o cargo', (await editar(gestor, ana.body, {})).body.cargo === 'Fisio Fumaça');
  assert('edição com vazio limpa o cargo', (await editar(admin, bia.body, { cargo: '' })).body.cargo === null);
  assert('quem é o único com a grafia pode corrigir a caixa', (await editar(gestor, ana.body, { cargo: 'FISIO Fumaça' })).body.cargo === 'FISIO Fumaça');
  assert('auto-edição não altera o cargo (403)', (await editar(gestor, uGestor, { cargo: 'Chefe Fumaça' })).status === 403);
  assert('auto-edição sem o cargo segue aceita', (await editar(gestor, uGestor, {})).status === 200);
  let r = await req(gestor, 'GET', '/api/usuarios/cargos');
  assert('sugestões de cargo', r.status === 200 && r.body.includes('FISIO Fumaça') && !r.body.includes('Fisio Fumaça'), r.body);
  assert('Técnico não consulta cargos (403)', (await req(tec, 'GET', '/api/usuarios/cargos')).status === 403);

  console.log('\nBusca e filtros');
  assert('por parte do nome, sem caixa', nomes(await listar(admin, 'busca=ana%20SILVA')).includes('Zfuma Ana Silva'));
  assert('por e-mail', nomes(await listar(admin, `busca=${encodeURIComponent(ana.body.email)}`)).join() === 'Zfuma Ana Silva');
  assert('por CPF com pontuação', (await listar(admin, 'busca=987.654')).total === 3);
  assert('por CPF só com dígitos', nomes(await listar(admin, 'busca=98765400100')).join() === 'Zfuma Ana Silva');
  assert('nome com número não vira busca por CPF', (await listar(admin, 'busca=zfuma%209')).total === 0);
  assert('cargo e situação combinados, sem diferença de caixa', nomes(await listar(diretor, 'cargo=fisio%20FUMA%C3%87A&situacao=ATIVO')).join() === 'Zfuma Ana Silva');
  await prisma.user.update({ where: { id: caio.body.id }, data: { ativo: false } });
  assert('inativos', nomes(await listar(gestor, 'busca=zfuma&situacao=INATIVO')).join() === 'Zfuma Caio');
  await prisma.user.update({ where: { id: ana.body.id }, data: { lockedUntil: new Date(Date.now() + 600_000) } });
  await prisma.user.update({ where: { id: bia.body.id }, data: { lockedUntil: new Date(Date.now() - 1000) } });
  assert('bloqueados: só o bloqueio em vigor', nomes(await listar(admin, 'busca=zfuma&situacao=BLOQUEADO')).join() === 'Zfuma Ana Silva');
  assert('papel', (await listar(admin, 'role=TECNICO&porPagina=100')).itens.every((u: any) => u.role === 'TECNICO'));
  assert('Admin filtra por Unidade', nomes(await listar(admin, `busca=zfuma&unidadeId=${uSec.unidadeId}`)).join() === 'Zfuma Bia');
  assert('parâmetros vazios equivalem a ausentes', (await listar(admin, 'busca=&role=&situacao=&sectorId=')).total === (await listar(admin, '')).total);
  assert('situação inválida é recusada (400)', (await req(admin, 'GET', '/api/usuarios?situacao=X')).status === 400);
  assert('resposta não traz o hash da senha', !JSON.stringify(await listar(admin, '')).includes('senhaHash'));

  console.log('\nEscopo');
  assert('Gestor não alcança outra Unidade pelo filtro', !nomes(await listar(gestor, `unidadeId=${uSec.unidadeId}&porPagina=100`)).includes('Zfuma Bia'));
  assert('Gestor não alcança outra área pelo filtro', (await listar(gestor, `sectorId=${manutencao.id}`)).total === 0);
  assert('Gestor não alcança Diretor ou Admin pelo papel', (await listar(gestor, 'role=ADMIN')).total === 0);
  assert('busca por CPF não sai do escopo', !nomes(await listar(gestor, 'busca=987.654')).includes('Zfuma Bia'));

  console.log('\nPaginação');
  await prisma.user.createMany({
    data: Array.from({ length: 45 }, (_, i) => ({
      nome: 'Zpag Homônimo', email: `p${i}${DOMINIO}`, senhaHash: 'x', role: 'SOLICITANTE' as const, unidadeId: uGestor.unidadeId,
    })),
  });
  const pags = await Promise.all([1, 2, 3, 4].map((p) => listar(gestor, `busca=zpag&pagina=${p}`)));
  assert('20, 20, 5 e 0 itens, total 45', pags.map((p) => p.itens.length).join() === '20,20,5,0' && pags.every((p) => p.total === 45), pags.map((p) => p.itens.length));
  assert('homônimos não se repetem entre páginas', new Set(pags.flatMap((p) => p.itens.map((u: any) => u.id))).size === 45);
  assert('porPagina acima de 100 é recusado (400)', (await req(gestor, 'GET', '/api/usuarios?porPagina=101')).status === 400);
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
