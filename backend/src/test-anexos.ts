/**
 * Fumaça da change anexos-multiplos-e-comprovacao (MEL-02 e MEL-05).
 * Requer o banco local com o seed: `npx tsx backend/src/test-anexos.ts`.
 * O armazenamento é simulado em memória (`setStorageDriver`); nada vai ao GCS.
 * Os chamados criados aqui são apagados ao final.
 */
import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import { ANEXO_MAX_BYTES, ANEXO_MAX_POR_ENVIO, dividirEmLotes } from '@helpdesk/shared';
import { ticketRoutes } from './routes/tickets.js';
import { prisma } from './lib/prisma.js';
import { signToken } from './lib/jwt.js';
import { setStorageDriver } from './lib/storage.js';

const fastify = Fastify({ logger: false });
fastify.register(multipart, { limits: { fileSize: ANEXO_MAX_BYTES, files: ANEXO_MAX_POR_ENVIO } });
fastify.register(ticketRoutes);

/** Armazenamento em memória; um nome contendo "FALHA" faz o envio falhar. */
const objetos = new Map<string, Buffer>();
setStorageDriver({
  async salvar(caminho, conteudo) {
    if (caminho.includes('FALHA')) throw new Error('falha simulada');
    const url = `mem://${caminho}`;
    objetos.set(url, conteudo);
    return url;
  },
  async apagar(url) {
    objetos.delete(url);
  },
});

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

interface Arq { nome: string; tipo: string; bytes?: number }
const PNG = 'image/png';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function multipartCorpo(campos: Record<string, string>, arquivos: Arq[]) {
  const boundary = '----fumaca' + Math.random().toString(16).slice(2);
  const partes: Buffer[] = [];
  for (const [k, v] of Object.entries(campos)) {
    partes.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  }
  for (const a of arquivos) {
    partes.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="anexos"; filename="${a.nome}"\r\nContent-Type: ${a.tipo}\r\n\r\n`));
    partes.push(Buffer.alloc(a.bytes ?? 100, 1));
    partes.push(Buffer.from('\r\n'));
  }
  partes.push(Buffer.from(`--${boundary}--\r\n`));
  return { payload: Buffer.concat(partes), contentType: `multipart/form-data; boundary=${boundary}` };
}

async function enviar(token: string, url: string, campos: Record<string, string>, arquivos: Arq[]) {
  const { payload, contentType } = multipartCorpo(campos, arquivos);
  const res = await fastify.inject({
    method: 'POST', url, payload, headers: { authorization: `Bearer ${token}`, 'content-type': contentType },
  });
  let body: any = null;
  try { body = res.json(); } catch { /* sem corpo */ }
  if (url === '/api/tickets' && body?.id) criados.push(body.id);
  return { status: res.statusCode, body };
}

async function req(token: string, method: 'GET' | 'PATCH' | 'DELETE', url: string, payload?: object) {
  const res = await fastify.inject({ method, url, payload, headers: { authorization: `Bearer ${token}` } });
  let body: any = null;
  try { body = res.json(); } catch { /* sem corpo */ }
  return { status: res.statusCode, body };
}

const anexosDe = (ticketId: number) => prisma.ticketAttachment.findMany({ where: { ticketId }, orderBy: { id: 'asc' } });

async function run() {
  const [tecMan, tecTI, gestorMan, gestorTI, solic] = await Promise.all([
    tokenDe('tecnico3@helpdesk.com'), tokenDe('tecnico@helpdesk.com'),
    tokenDe('gestor2@helpdesk.com'), tokenDe('gestor@helpdesk.com'), tokenDe('solicitante@helpdesk.com'),
  ]);
  const manutencao = await prisma.sector.findFirstOrThrow({ where: { nome: 'Manutenção' } });
  const ptMan = await prisma.problemType.findFirstOrThrow({ where: { sectorId: manutencao.id, ativo: true } });
  const base = { descricao: 'Chamado do teste de fumaça da E2.', sectorId: String(manutencao.id), problemTypeId: String(ptMan.id) };

  console.log('\nAbertura com vários arquivos (MEL-02)');
  const tres = await enviar(solic, '/api/tickets', { ...base, local: 'Sala Anexos 1' },
    [{ nome: 'a.png', tipo: PNG }, { nome: 'b.pdf', tipo: 'application/pdf' }, { nome: 'c.xlsx', tipo: XLSX }]);
  const id = tres.body?.id as number;
  let lista = await anexosDe(id);
  assert('abre com 3 arquivos (inclui XLSX)', tres.status === 201 && lista.length === 3 && lista.every((a) => a.origem === 'ABERTURA'), JSON.stringify(tres));
  const hAb = await prisma.ticketHistory.findFirstOrThrow({ where: { ticketId: id, type: 'ABERTURA' } });
  assert('ABERTURA registra os nomes', JSON.stringify((hAb.content as any).anexos) === '["a.png","b.pdf","c.xlsx"]');

  const dez = await enviar(solic, '/api/tickets', { ...base, local: 'Sala Anexos 2' },
    Array.from({ length: 10 }, (_, i) => ({ nome: `f${i}.png`, tipo: PNG })));
  assert('abre com 10 arquivos', dez.status === 201 && (await anexosDe(dez.body.id)).length === 10, JSON.stringify(dez));

  const antes = await prisma.ticket.count();
  const onze = await enviar(solic, '/api/tickets', { ...base, local: 'Sala Anexos 3' },
    Array.from({ length: 11 }, (_, i) => ({ nome: `g${i}.png`, tipo: PNG })));
  assert('11 arquivos: 400 e nenhum chamado criado', onze.status === 400 && (await prisma.ticket.count()) === antes, JSON.stringify(onze));
  const exe = await enviar(solic, '/api/tickets', { ...base, local: 'Sala Anexos 3' }, [{ nome: 'x.exe', tipo: 'application/x-msdownload' }]);
  assert('tipo proibido: 400 com a lista de tipos', exe.status === 400 && String(exe.body?.error).includes('DOC, DOCX, XLS, XLSX'), JSON.stringify(exe));
  const grande = await enviar(solic, '/api/tickets', { ...base, local: 'Sala Anexos 3' }, [{ nome: 'g.png', tipo: PNG, bytes: ANEXO_MAX_BYTES + 10 }]);
  assert('arquivo acima de 5 MB: 400', grande.status === 400 && String(grande.body?.error).includes('5 MB'), JSON.stringify(grande));
  const objsAntes = objetos.size;
  const falha = await enviar(solic, '/api/tickets', { ...base, local: 'Sala Anexos 3' }, [{ nome: 'ok.png', tipo: PNG }, { nome: 'FALHA.png', tipo: PNG }]);
  assert('falha no envio: 502, sem chamado e sem objetos órfãos',
    falha.status === 502 && (await prisma.ticket.count()) === antes && objetos.size === objsAntes, JSON.stringify(falha));

  console.log('\nPayload da API');
  const det = await req(solic, 'GET', `/api/tickets/${id}`);
  assert('detalhe traz anexos com origem e autor, sem campos legados',
    det.body?.anexos?.length === 3 && det.body.anexos[0].enviadoPor?.nome && !('anexoUrl' in det.body), JSON.stringify(det.body?.anexos?.[0]));
  const lst = await req(gestorMan, 'GET', '/api/tickets?limit=100');
  const item = lst.body.data.find((x: any) => x.id === id);
  assert('listagem traz anexosCount', item?.anexosCount === 3 && !('anexoUrl' in item), JSON.stringify(item));

  console.log('\nAcréscimo na abertura');
  assert('autor acrescenta', (await enviar(solic, `/api/tickets/${id}/anexos`, { origem: 'ABERTURA' }, [{ nome: 'd.jpg', tipo: 'image/jpeg' }])).status === 201);
  assert('Gestor da área não anexa na abertura (403)', (await enviar(gestorMan, `/api/tickets/${id}/anexos`, { origem: 'ABERTURA' }, [{ nome: 'e.png', tipo: PNG }])).status === 403);
  assert('Gestor de outra área: 404', (await enviar(gestorTI, `/api/tickets/${id}/anexos`, { origem: 'ABERTURA' }, [{ nome: 'e.png', tipo: PNG }])).status === 404);
  assert('envio sem arquivo: 400', (await enviar(solic, `/api/tickets/${id}/anexos`, { origem: 'ABERTURA' }, [])).status === 400);
  const hEd = await prisma.ticketHistory.findFirst({ where: { ticketId: id, type: 'EDICAO' }, orderBy: { id: 'desc' } });
  assert('acréscimo vai ao histórico', (hEd?.content as any)?.campo === 'anexos' && (hEd?.content as any)?.para === 'd.jpg' && (hEd?.content as any)?.de === null);

  console.log('\nComprovação (MEL-05)');
  assert('comprovação com chamado Aberto: 422', (await enviar(gestorMan, `/api/tickets/${id}/anexos`, { origem: 'CONCLUSAO' }, [{ nome: 'os.pdf', tipo: 'application/pdf' }])).status === 422);
  await req(tecMan, 'PATCH', `/api/tickets/${id}/assign`);
  assert('Técnico de outra área: 404', (await enviar(tecTI, `/api/tickets/${id}/anexos`, { origem: 'CONCLUSAO' }, [{ nome: 'os.pdf', tipo: 'application/pdf' }])).status === 404);
  assert('autor não anexa comprovação (403)', (await enviar(solic, `/api/tickets/${id}/anexos`, { origem: 'CONCLUSAO' }, [{ nome: 'os.pdf', tipo: 'application/pdf' }])).status === 403);
  const comp = await enviar(tecMan, `/api/tickets/${id}/anexos`, { origem: 'CONCLUSAO' },
    [{ nome: 'reparo.jpg', tipo: 'image/jpeg' }, { nome: 'os.doc', tipo: 'application/msword' }, { nome: 'custos.xls', tipo: 'application/vnd.ms-excel' }]);
  assert('Técnico atribuído anexa comprovação (DOC, XLS)', comp.status === 201 && comp.body?.anexos?.length === 3 && comp.body.anexos.every((a: any) => a.origem === 'CONCLUSAO'), JSON.stringify(comp));
  await req(tecMan, 'PATCH', `/api/tickets/${id}/status`, { status: 'RESOLVIDO', solucao: 'Reparo concluído e testado.' });
  assert('Gestor da área anexa comprovação depois de resolvido', (await enviar(gestorMan, `/api/tickets/${id}/anexos`, { origem: 'CONCLUSAO' }, [{ nome: 'os-assinada.pdf', tipo: 'application/pdf' }])).status === 201);

  // Técnico do escopo não atribuído: outro chamado, atribuído ao tecnico3.
  const outro = await enviar(solic, '/api/tickets', { ...base, local: 'Sala Anexos 4' }, []);
  await req(gestorMan, 'PATCH', `/api/tickets/${outro.body.id}/assign`);
  const nAtrib = await enviar(tecMan, `/api/tickets/${outro.body.id}/anexos`, { origem: 'CONCLUSAO' }, [{ nome: 'x.png', tipo: PNG }]);
  assert('Técnico do escopo não atribuído: 403', nAtrib.status === 403, JSON.stringify(nAtrib));
  assert('origem inválida: 400', (await enviar(solic, `/api/tickets/${id}/anexos`, { origem: 'OUTRA' }, [{ nome: 'x.png', tipo: PNG }])).status === 400);

  console.log('\nRemoção');
  lista = await anexosDe(id);
  const doSolic = lista.find((a) => a.nome === 'd.jpg')!;
  const doTec = lista.find((a) => a.nome === 'reparo.jpg')!;
  assert('Gestor não remove anexo do Solicitante (403)', (await req(gestorMan, 'DELETE', `/api/tickets/${id}/anexos/${doSolic.id}`)).status === 403);
  assert('Solicitante não remove comprovação do Técnico (403)', (await req(solic, 'DELETE', `/api/tickets/${id}/anexos/${doTec.id}`)).status === 403);
  assert('anexo de outro chamado: 404', (await req(solic, 'DELETE', `/api/tickets/${outro.body.id}/anexos/${doSolic.id}`)).status === 404);
  const rem = await req(solic, 'DELETE', `/api/tickets/${id}/anexos/${doSolic.id}`);
  assert('quem enviou remove; objeto apagado', rem.status === 200 && !(await prisma.ticketAttachment.findUnique({ where: { id: doSolic.id } })) && !objetos.has(doSolic.url));
  const hRem = await prisma.ticketHistory.findFirst({ where: { ticketId: id, type: 'EDICAO' }, orderBy: { id: 'desc' } });
  assert('remoção vai ao histórico', (hRem?.content as any)?.de === 'd.jpg' && (hRem?.content as any)?.para === null);

  console.log('\nChamado fechado');
  await req(gestorMan, 'PATCH', `/api/tickets/${id}/admin-close`);
  const tk = await prisma.ticket.findUniqueOrThrow({ where: { id } });
  assert('(pré-condição) chamado fechado', tk.status === 'FECHADO', tk.status);
  assert('fechado: acréscimo 422', (await enviar(solic, `/api/tickets/${id}/anexos`, { origem: 'ABERTURA' }, [{ nome: 'z.png', tipo: PNG }])).status === 422);
  assert('fechado: comprovação 422', (await enviar(gestorMan, `/api/tickets/${id}/anexos`, { origem: 'CONCLUSAO' }, [{ nome: 'z.png', tipo: PNG }])).status === 422);
  assert('fechado: remoção 422', (await req(tecMan, 'DELETE', `/api/tickets/${id}/anexos/${doTec.id}`)).status === 422);

  console.log('\nLotes (D9)');
  const mb = 1024 * 1024;
  const lotes = dividirEmLotes(Array.from({ length: 10 }, () => ({ size: 5 * mb })));
  assert('10 × 5 MB viram 2 lotes de 5', lotes.length === 2 && lotes.every((l) => l.length === 5));
  const pequenos = dividirEmLotes(Array.from({ length: 10 }, () => ({ size: 300 * 1024 })));
  assert('10 fotos pequenas cabem num lote', pequenos.length === 1);
}

run()
  .catch((err) => {
    console.error(err);
    falhas++;
  })
  .finally(async () => {
    if (criados.length) {
      await prisma.notification.deleteMany({ where: { ticketId: { in: criados } } });
      await prisma.satisfaction.deleteMany({ where: { ticketId: { in: criados } } });
      await prisma.ticketHistory.deleteMany({ where: { ticketId: { in: criados } } });
      await prisma.ticket.deleteMany({ where: { id: { in: criados } } });
    }
    await prisma.$disconnect();
    await fastify.close();
    console.log(falhas === 0 ? '\nTodos os cenários passaram.' : `\n${falhas} falha(s).`);
    process.exit(falhas === 0 ? 0 : 1);
  });
