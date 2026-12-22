/**
 * Agregação da causa-raiz (MEL-10): funções puras sobre linhas já agrupadas pelo banco. As
 * consultas ficam em `routes/reports.ts`, junto do escopo por papel.
 *
 * "O mesmo local" é a Unidade onde ele fica mais o nome sem diferença de caixa, e não o
 * `localId`: assim os informados como "Outro" também aparecem, que são os que a gestão precisa
 * enxergar para cadastrar.
 */
export const RANKING_MAX = 10;
export const MATRIZ_TIPOS_MAX = 8;

/** Chamados do escopo por local × Tipo de Problema. */
export interface LinhaLocalTipo {
  /** Nome atual do cadastro ou, sem vínculo, o texto do chamado. */
  local: string | null;
  cadastrado: boolean;
  unidadeId: number;
  unidade: string;
  problemTypeId: number | null;
  problemType: string | null;
  sector: string;
  total: number;
}

/** Chamados do escopo por quem os abriu. */
export interface LinhaSolicitante {
  id: number;
  nome: string;
  cargo: string | null;
  unidadeId: number;
  unidade: string;
  total: number;
}

interface Ranking<T> {
  itens: T[];
  /** Quantos itens existem ao todo, incluídos os que passaram do corte. */
  totalItens: number;
}

const chaveTexto = (texto: string) => texto.toLocaleLowerCase('pt-BR');

/** Mais chamados primeiro; o empate vai pelo nome, para a ordem não mudar entre consultas. */
const porTotal = <T extends { nome: string; total: number }>(a: T, b: T) =>
  b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR');

function ranking<T extends { nome: string; total: number }>(itens: T[]): Ranking<T> {
  return { itens: [...itens].sort(porTotal).slice(0, RANKING_MAX), totalItens: itens.length };
}

/**
 * Ranking de locais e matriz Local × Tipo de Problema. A Unidade só acompanha o item quando
 * difere da do filtro: num relatório de uma Unidade, repeti-la em toda linha seria ruído.
 */
export function agregarLocais(linhas: LinhaLocalTipo[], unidadeDoFiltro?: number) {
  const locais = new Map<string, {
    nome: string; unidade: string | null; cadastrado: boolean; total: number; porTipo: Map<string, number>;
  }>();
  const tipos = new Map<string, { nome: string; sector: string | null; total: number }>();
  let semLocal = 0;

  for (const l of linhas) {
    if (!l.local) {
      semLocal += l.total;
      continue;
    }
    const chaveLocal = `${l.unidadeId}|${chaveTexto(l.local)}`;
    const local = locais.get(chaveLocal) ?? {
      nome: l.local,
      unidade: l.unidadeId === unidadeDoFiltro ? null : l.unidade,
      cadastrado: false,
      total: 0,
      porTipo: new Map<string, number>(),
    };
    locais.set(chaveLocal, local);
    // Vale a grafia do cadastro quando o mesmo lugar também foi digitado como "Outro".
    if (l.cadastrado && !local.cadastrado) {
      local.nome = l.local;
      local.cadastrado = true;
    }
    local.total += l.total;

    const chaveTipo = String(l.problemTypeId);
    local.porTipo.set(chaveTipo, (local.porTipo.get(chaveTipo) ?? 0) + l.total);
    const tipo = tipos.get(chaveTipo) ?? {
      nome: l.problemType ?? 'Sem tipo de problema',
      sector: l.problemTypeId === null ? null : l.sector,
      total: 0,
    };
    tipos.set(chaveTipo, tipo);
    tipo.total += l.total;
  }

  const top = ranking([...locais.values()]);

  // As colunas saem dos locais exibidos: um tipo frequente só fora do corte daria coluna vazia.
  const totalNaMatriz = (chave: string) => top.itens.reduce((acc, l) => acc + (l.porTipo.get(chave) ?? 0), 0);
  const candidatos = [...tipos.entries()]
    .map(([chave, t]) => ({ chave, nome: t.nome, sector: t.sector, total: totalNaMatriz(chave) }))
    .filter((t) => t.total > 0)
    .sort(porTotal);
  const colunas = candidatos.slice(0, MATRIZ_TIPOS_MAX);
  const temOutros = candidatos.length > colunas.length;
  const nomeRepetido = (nome: string) => colunas.filter((c) => c.nome === nome).length > 1;

  return {
    locais: {
      totalItens: top.totalItens,
      itens: top.itens.map(({ nome, unidade, cadastrado, total }) => ({ nome, unidade, cadastrado, total })),
    },
    semLocal,
    matriz: {
      /** `soma`: a coluna reúne vários tipos, então não é comparável às demais. */
      tipos: [
        ...colunas.map((c) => ({ nome: c.nome, sector: nomeRepetido(c.nome) ? c.sector : null, soma: false })),
        ...(temOutros ? [{ nome: 'Outros tipos', sector: null, soma: true }] : []),
      ],
      /** Na ordem de `locais.itens`; cada linha soma o total do local. */
      valores: top.itens.map((l) => {
        const celulas = colunas.map((c) => l.porTipo.get(c.chave) ?? 0);
        return temOutros ? [...celulas, l.total - celulas.reduce((a, b) => a + b, 0)] : celulas;
      }),
    },
  };
}

/** Rankings de pessoas (por id, homônimos não se somam) e de funções (a atual do cadastro). */
export function agregarSolicitantes(linhas: LinhaSolicitante[], unidadeDoFiltro?: number) {
  const funcoes = new Map<string, { nome: string; pessoas: number; total: number }>();
  let semFuncao = 0;
  for (const s of linhas) {
    if (!s.cargo) {
      semFuncao += s.total;
      continue;
    }
    const chave = chaveTexto(s.cargo);
    const funcao = funcoes.get(chave) ?? { nome: s.cargo, pessoas: 0, total: 0 };
    funcoes.set(chave, funcao);
    funcao.pessoas += 1;
    funcao.total += s.total;
  }
  return {
    solicitantes: ranking(
      linhas.map((s) => ({
        id: s.id,
        nome: s.nome,
        cargo: s.cargo,
        unidade: s.unidadeId === unidadeDoFiltro ? null : s.unidade,
        total: s.total,
      })),
    ),
    funcoes: ranking([...funcoes.values()]),
    semFuncao,
  };
}
