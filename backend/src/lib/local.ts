/**
 * Normalização do local do chamado e composição do título derivado.
 *
 * O Solicitante não escreve mais o título: ele é composto pelo servidor como
 * `Tipo de Problema — Local`. Esta é a única fórmula da composição — os dois
 * caminhos de criação de chamado (com e sem anexo) chamam daqui.
 */

import type { Prisma } from '@prisma/client';
import { prisma } from './prisma.js';

/** Teto da coluna `Ticket.titulo` no banco. */
export const MAX_TITULO_LENGTH = 100;

/** Separador entre o Tipo de Problema e o local no título composto. */
const TITULO_SEPARATOR = ' — ';

/** Marca de corte aplicada quando a composição não cabe no teto. */
const TRUNCATION_MARK = '…';

/**
 * Apara as extremidades e colapsa espaços internos repetidos, de modo que
 * "  Sala   de Medicação  " e "Sala de Medicação" sejam o mesmo local.
 */
export function normalizeLocal(valor: string): string {
  return valor.replace(/\s+/g, ' ').trim();
}

/**
 * Unidade onde fica o ambiente do chamado. Uma transferência (MEL-04) troca quem atende, não o
 * lugar do problema: é contra esta Unidade, e não a do chamado, que o local é resolvido.
 */
export function unidadeDoLocal(ticket: { unidadeId: number; localUnidadeId: number | null }): number {
  return ticket.localUnidadeId ?? ticket.unidadeId;
}

/** Cliente Prisma ou transação em curso. */
type Db = Pick<Prisma.TransactionClient, '$queryRaw' | '$executeRaw' | 'local'>;

/** Recusa do local informado; as rotas respondem 400 com a mensagem. */
export class LocalErro extends Error {}

/**
 * Local da Unidade com esse nome, ativo ou não, sem diferença de caixa. A comparação é a mesma
 * `lower()` do índice único; o `equals` insensível do Prisma vira ILIKE, em que `%` e `_` no nome
 * casariam com qualquer coisa.
 */
export async function buscarLocalPorNome(nome: string, unidadeId: number, db: Db = prisma) {
  const linhas = await db.$queryRaw<Array<{ id: number; nome: string; ativo: boolean }>>`
    SELECT "id", "nome", "ativo" FROM "Local"
    WHERE "unidadeId" = ${unidadeId} AND lower("nome") = lower(${nome})`;
  return linhas[0] ?? null;
}

/**
 * Resolve o local de um chamado contra o cadastro da Unidade **do local** (E4, D2; `unidadeDoLocal()`). É a fonte
 * única da regra: as duas formas de abertura e a correção passam por aqui.
 *
 * - `localId`: tem de ser um local ativo dessa Unidade; o texto é o nome do cadastro.
 * - `local` (texto de "Outro"): se coincidir com um local ativo, vincula a ele com a grafia do
 *   cadastro; senão fica sem vínculo, com o texto normalizado.
 */
export async function resolverLocalDoChamado(
  informado: { localId?: number; local?: string },
  unidadeId: number,
): Promise<{ localId: number | null; texto: string }> {
  if (informado.localId !== undefined) {
    const local = await prisma.local.findFirst({
      where: { id: informado.localId, unidadeId, ativo: true },
      select: { id: true, nome: true },
    });
    if (!local) {
      throw new LocalErro('O local escolhido não está disponível. Escolha outro local da lista.');
    }
    return { localId: local.id, texto: local.nome };
  }

  const texto = normalizeLocal(informado.local ?? '');
  const existente = await buscarLocalPorNome(texto, unidadeId);
  return existente?.ativo
    ? { localId: existente.id, texto: existente.nome }
    : { localId: null, texto };
}

/**
 * Vincula ao local os chamados "Outro" da Unidade cujo texto coincide, sem diferença de caixa
 * (E4, D4). O texto e o título dos chamados não mudam. Devolve quantos foram vinculados.
 */
export async function vincularChamadosOutro(
  local: { id: number; nome: string; unidadeId: number },
  db: Db = prisma,
): Promise<number> {
  return db.$executeRaw`
    UPDATE "Ticket" SET "localId" = ${local.id}
    WHERE COALESCE("localUnidadeId", "unidadeId") = ${local.unidadeId} AND "localId" IS NULL AND lower("local") = lower(${local.nome})`;
}

/**
 * Compõe o título do chamado como `Tipo de Problema — Local`, respeitando o
 * teto de 100 caracteres da coluna.
 *
 * Quando a composição estoura, o nome do Tipo de Problema é preservado por
 * inteiro e o local é encurtado com marca de corte: o tipo é vocabulário
 * controlado (curto e previsível) e o local é texto livre. Se o tipo sozinho
 * já estourar — nem `ProblemType.nome` nem `Sector.nome` têm teto no schema —
 * o conjunto é truncado, também com marca de corte.
 */
export function buildTicketTitulo(problemTypeNome: string, local: string): string {
  const tipo = normalizeLocal(problemTypeNome);
  const localNormalizado = normalizeLocal(local);
  const base = `${tipo}${TITULO_SEPARATOR}${localNormalizado}`;

  if (base.length <= MAX_TITULO_LENGTH) {
    return base;
  }

  // Espaço que sobra para o local depois do tipo, do separador e da marca de corte.
  const espacoParaLocal =
    MAX_TITULO_LENGTH - tipo.length - TITULO_SEPARATOR.length - TRUNCATION_MARK.length;

  if (espacoParaLocal >= 1) {
    return `${tipo}${TITULO_SEPARATOR}${localNormalizado.slice(0, espacoParaLocal)}${TRUNCATION_MARK}`;
  }

  // O tipo sozinho (ou com o separador) já não cabe: trunca o conjunto.
  return `${base.slice(0, MAX_TITULO_LENGTH - TRUNCATION_MARK.length)}${TRUNCATION_MARK}`;
}
