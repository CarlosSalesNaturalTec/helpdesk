import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { getCausaRaiz, type CausaRaizData, type ReportScopeFilters } from '../api/reports.js';

interface ItemRanking {
  chave: string | number;
  nome: string;
  detalhe?: string;
  total: number;
}

const chamados = (n: number) => `${n} ${n === 1 ? 'chamado' : 'chamados'}`;
const percentual = (n: number, total: number) =>
  `${((n / total) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const detalhes = (...partes: (string | null | false)[]) => partes.filter(Boolean).join(' · ') || undefined;

const RankingBarras: React.FC<{
  titulo: string;
  itens: ItemRanking[];
  totalItens: number;
  /** Total de chamados do escopo: a base dos percentuais. */
  total: number;
  /** Chamados que não puderam entrar neste ranking. */
  fora?: string | false;
}> = ({ titulo, itens, totalItens, total, fora }) => (
  <section className="glass-panel">
    <h3>{titulo}</h3>
    <ol className="ranking">
      {itens.map((item) => (
        <li key={item.chave}>
          <div className="ranking-linha">
            <div className="ranking-nome">
              {item.nome}
              {item.detalhe && <div className="ranking-detalhe">{item.detalhe}</div>}
            </div>
            <div className="ranking-valor" title={`${chamados(item.total)} de ${total} no período`}>
              {item.total} <span>({percentual(item.total, total)})</span>
            </div>
          </div>
          <div className="ranking-barra" style={{ width: `${(item.total / itens[0].total) * 100}%` }} aria-hidden="true" />
        </li>
      ))}
    </ol>
    {itens.length === 0 && <p className="causa-raiz-nota">Nenhum item para exibir.</p>}
    {totalItens > itens.length && <p className="causa-raiz-nota">Exibindo os {itens.length} primeiros de {totalItens}.</p>}
    {fora && <p className="causa-raiz-nota">{fora}</p>}
  </section>
);

const NIVEIS = 5;

const Matriz: React.FC<{ data: CausaRaizData }> = ({ data }) => {
  const { tipos, valores } = data.matriz;
  // "Outros tipos" fica fora da escala: por somar vários tipos, apagaria a cor dos demais.
  const maximo = Math.max(...valores.flatMap((linha) => linha.filter((_, j) => !tipos[j].soma)));
  return (
    <section className="glass-panel causa-raiz-matriz">
      <h3>Local × Tipo de Problema</h3>
      <p className="causa-raiz-nota" style={{ marginTop: 4 }}>
        Quantos chamados de cada tipo cada local teve. Quanto mais escura a célula, mais chamados.
      </p>
      <div className="matriz-rolagem" tabIndex={0} role="region" aria-label="Matriz de Local por Tipo de Problema">
        <table className="matriz">
          <thead>
            <tr>
              <th scope="col">Local</th>
              {tipos.map((t, i) => (
                <th key={i} scope="col">
                  {t.nome}
                  {t.sector && <div className="ranking-detalhe">{t.sector}</div>}
                </th>
              ))}
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {data.locais.itens.map((local, i) => (
              <tr key={i}>
                <th scope="row">
                  {local.nome}
                  {local.unidade && <div className="ranking-detalhe">{local.unidade}</div>}
                </th>
                {valores[i].map((v, j) => (
                  <td
                    key={j}
                    className={`matriz-n${tipos[j].soma ? 0 : Math.ceil((v / maximo) * NIVEIS)}`}
                    title={`${local.nome} · ${tipos[j].nome}: ${chamados(v)}`}
                  >
                    {v}
                  </td>
                ))}
                <td className="matriz-total">{local.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.locais.totalItens > data.locais.itens.length && (
        <p className="causa-raiz-nota">
          Exibindo os {data.locais.itens.length} locais com mais chamados, de {data.locais.totalItens}.
        </p>
      )}
    </section>
  );
};

/** De onde e de quem vêm os chamados (MEL-10), com os filtros da tela. Não vai para o PDF. */
export const CausaRaiz: React.FC<{ filters: ReportScopeFilters }> = ({ filters }) => {
  const { periodo, dataInicio, dataFim, unidadeId, sectorId } = filters;
  const { data, isLoading, isError } = useQuery({
    queryKey: ['causaRaiz', periodo, dataInicio, dataFim, unidadeId, sectorId],
    queryFn: () => getCausaRaiz({ periodo, dataInicio, dataFim, unidadeId, sectorId }),
  });

  return (
    <section className="causa-raiz">
      <h2 style={{ fontSize: '24px', marginBottom: '4px' }}>Causa-raiz</h2>
      <p style={{ color: 'var(--text-muted)' }}>
        De onde e de quem vêm os chamados do período. Estas análises aparecem só na tela, não no PDF.
      </p>

      {isLoading && <p className="causa-raiz-nota">Carregando análises...</p>}
      {isError && (
        <p className="causa-raiz-nota" role="alert" style={{ color: 'var(--danger)' }}>
          Não foi possível carregar as análises de causa-raiz.
        </p>
      )}
      {data && data.total === 0 && (
        <p className="causa-raiz-nota">Não há dados disponíveis para os filtros selecionados</p>
      )}
      {data && data.total > 0 && (
        <>
          <div className="causa-raiz-grade">
            <RankingBarras
              titulo="Locais com mais chamados"
              total={data.total}
              totalItens={data.locais.totalItens}
              itens={data.locais.itens.map((l, i) => ({
                chave: i,
                nome: l.nome,
                detalhe: detalhes(l.unidade, !l.cadastrado && 'não cadastrado'),
                total: l.total,
              }))}
              fora={data.semLocal > 0 && `Fora do ranking: ${chamados(data.semLocal)} sem local registrado.`}
            />
            <RankingBarras
              titulo="Solicitantes"
              total={data.total}
              totalItens={data.solicitantes.totalItens}
              itens={data.solicitantes.itens.map((s) => ({
                chave: s.id,
                nome: s.nome,
                detalhe: detalhes(s.cargo, s.unidade),
                total: s.total,
              }))}
            />
            <RankingBarras
              titulo="Funções"
              total={data.total}
              totalItens={data.funcoes.totalItens}
              itens={data.funcoes.itens.map((f) => ({
                chave: f.nome,
                nome: f.nome,
                detalhe: `${f.pessoas} ${f.pessoas === 1 ? 'pessoa' : 'pessoas'}`,
                total: f.total,
              }))}
              fora={data.semFuncao > 0 && `Fora do ranking: ${chamados(data.semFuncao)} de pessoas sem função no cadastro.`}
            />
          </div>
          {data.locais.itens.length > 0 && <Matriz data={data} />}
        </>
      )}
    </section>
  );
};
