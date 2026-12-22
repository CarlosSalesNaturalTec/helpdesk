import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LOCAL_MAX_LENGTH, localNomeSchema } from '@helpdesk/shared';
import { apiClient } from '../../api/client.js';
import { criarLocal, editarLocal, getLocaisGestao, getLocaisOutros, type Local, type LocalOutro } from '../../api/locais.js';
import { useAuth } from '../../context/AuthContext.js';
import { semAcento } from '../../utils/texto.js';

const mensagemDeErro = (err: any, padrao: string) => {
  const detalhe = err?.response?.data?.error;
  return typeof detalhe === 'string' ? detalhe : padrao;
};

const BOTAO_LINHA: React.CSSProperties = { padding: '6px 12px', fontSize: '13px' };

/** Cadastro de Locais por Unidade (MEL-08): Admin em qualquer uma; Diretor e Gestor na própria. */
export const Locais: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'ADMIN';

  const [unidadeEscolhida, setUnidadeEscolhida] = useState<number | null>(null);
  const unidadeId = (isAdmin && unidadeEscolhida) || user?.unidadeId;
  const [busca, setBusca] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  /** Modal: `null` fechado; `local` nulo = criação. */
  const [modal, setModal] = useState<{ local: Local | null } | null>(null);
  const [nome, setNome] = useState('');
  const [erroModal, setErroModal] = useState<string | null>(null);

  const { data: unidades = [] } = useQuery({
    queryKey: ['unidades'],
    queryFn: async () => (await apiClient.get<Array<{ id: number; nome: string }>>('/api/unidades')).data,
  });
  const locaisQuery = useQuery({
    queryKey: ['locais', 'gestao', unidadeId],
    queryFn: () => getLocaisGestao(unidadeId),
    enabled: !!unidadeId,
  });
  const outrosQuery = useQuery({
    queryKey: ['locais', 'outros', unidadeId],
    queryFn: () => getLocaisOutros(unidadeId),
    enabled: !!unidadeId,
  });

  const gravar = useMutation({
    mutationFn: (op: { id?: number; nome?: string; ativo?: boolean }) =>
      op.id ? editarLocal(op.id, { nome: op.nome, ativo: op.ativo }) : criarLocal({ nome: op.nome!, unidadeId }),
    onSuccess: (r) => {
      // Alcança também a lista da abertura de chamados.
      queryClient.invalidateQueries({ queryKey: ['locais'] });
      setModal(null);
      setAviso(
        r.chamadosVinculados > 0
          ? `Local "${r.nome}" salvo. ${r.chamadosVinculados} chamado(s) informado(s) como "Outro" passaram a apontar para ele.`
          : `Local "${r.nome}" salvo.`,
      );
    },
  });

  const abrirModal = (local: Local | null) => {
    setNome(local?.nome ?? '');
    setErroModal(null);
    setErro(null);
    setAviso(null);
    setModal({ local });
  };

  const salvarModal = (e: React.FormEvent) => {
    e.preventDefault();
    const parse = localNomeSchema.safeParse(nome);
    if (!parse.success) {
      setErroModal(parse.error.issues[0].message);
      return;
    }
    setErroModal(null);
    gravar.mutate(
      { id: modal?.local?.id, nome: parse.data },
      { onError: (err) => setErroModal(mensagemDeErro(err, 'Falha ao salvar o local.')) },
    );
  };

  /** Ações diretas nas linhas: o erro aparece no topo da página. */
  const gravarDaLinha = (op: { id?: number; nome?: string; ativo?: boolean }) => {
    setErro(null);
    setAviso(null);
    gravar.mutate(op, { onError: (err) => setErro(mensagemDeErro(err, 'Falha ao salvar o local.')) });
  };

  const incluirOutro = (o: LocalOutro) =>
    gravarDaLinha(o.localExistente ? { id: o.localExistente.id, ativo: true } : { nome: o.texto });
  const rotuloInclusao = (o: LocalOutro) =>
    !o.localExistente ? 'Incluir no cadastro' : o.localExistente.ativo ? 'Vincular ao cadastro' : 'Reativar no cadastro';

  const termo = semAcento(busca.trim());
  const locais = (locaisQuery.data ?? []).filter((l) => semAcento(l.nome).includes(termo));
  const outros = outrosQuery.data ?? [];
  const nomeUnidade = unidades.find((u) => u.id === unidadeId)?.nome ?? user?.unidadeNome;

  return (
    <div className="main-content">
      <div className="flex-row-between" style={{ marginBottom: '32px' }}>
        <div>
          <h1 className="page-title">Locais</h1>
          <p style={{ color: 'var(--text-muted)' }}>
            Ambientes oferecidos na abertura de chamados{nomeUnidade ? `: ${nomeUnidade}` : ''}.
          </p>
        </div>
        <button onClick={() => abrirModal(null)} className="btn btn-primary">
          Novo Local
        </button>
      </div>

      {erro && <div role="alert" className="alert alert-danger" style={{ marginBottom: '24px' }}>{erro}</div>}
      {aviso && <div role="status" className="alert alert-success" style={{ marginBottom: '24px' }}>{aviso}</div>}

      <div className="glass-panel filter-bar" style={{ padding: '20px', marginBottom: '24px' }}>
        <div className="filter-field-grow">
          <input
            type="text"
            className="input-field"
            placeholder="Buscar local..."
            aria-label="Buscar local"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
        {isAdmin && (
          <div className="filter-field">
            <select
              className="input-field"
              aria-label="Unidade"
              value={unidadeId ?? ''}
              onChange={(e) => {
                setUnidadeEscolhida(Number(e.target.value));
                setErro(null);
                setAviso(null);
              }}
            >
              {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
            </select>
          </div>
        )}
      </div>

      {locaisQuery.isLoading ? (
        <div style={{ textAlign: 'center', padding: '40px' }}>Carregando locais...</div>
      ) : locaisQuery.isError ? (
        <div className="alert alert-danger">Não foi possível carregar os locais.</div>
      ) : (
        <div className="glass-panel data-table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Situação</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {locais.length === 0 ? (
                <tr>
                  <td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    {termo ? 'Nenhum local encontrado.' : 'Nenhum local cadastrado nesta Unidade.'}
                  </td>
                </tr>
              ) : (
                locais.map((l) => (
                  <tr key={l.id}>
                    <td style={{ fontWeight: 500, opacity: l.ativo ? 1 : 0.6 }}>{l.nome}</td>
                    <td>
                      <span style={{ color: l.ativo ? 'var(--success)' : 'var(--danger)', fontSize: '14px', fontWeight: 600 }}>
                        {l.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                        <button className="btn btn-secondary" style={BOTAO_LINHA} onClick={() => abrirModal(l)}>
                          Renomear
                        </button>
                        <button
                          className="btn btn-secondary"
                          style={BOTAO_LINHA}
                          disabled={gravar.isPending}
                          onClick={() => gravarDaLinha({ id: l.id, ativo: !l.ativo })}
                        >
                          {l.ativo ? 'Inativar' : 'Reativar'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <h2 style={{ fontSize: '22px', margin: '40px 0 8px' }}>Informados como "Outro"</h2>
      <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>
        Locais descritos em chamados e ainda fora do cadastro. Ao incluir um deles, os chamados com o mesmo texto passam a apontar para o novo local.
      </p>
      {outrosQuery.isError ? (
        <div className="alert alert-danger">Não foi possível carregar os locais informados como "Outro".</div>
      ) : (
        <div className="glass-panel data-table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Texto informado</th>
                <th>Chamados</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {outros.length === 0 ? (
                <tr>
                  <td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    {outrosQuery.isLoading ? 'Carregando...' : 'Nenhum local pendente de inclusão.'}
                  </td>
                </tr>
              ) : (
                outros.map((o) => (
                  <tr key={o.texto}>
                    <td style={{ fontWeight: 500 }}>{o.texto}</td>
                    <td>{o.chamados}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn btn-secondary" style={BOTAO_LINHA} disabled={gravar.isPending} onClick={() => incluirOutro(o)}>
                        {rotuloInclusao(o)}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ backgroundColor: 'var(--bg-card-solid)' }}>
            <h3 style={{ fontSize: '20px', marginBottom: '24px' }}>{modal.local ? 'Renomear Local' : 'Novo Local'}</h3>
            {erroModal && <div role="alert" className="alert alert-danger" style={{ marginBottom: '20px' }}>{erroModal}</div>}
            <form onSubmit={salvarModal}>
              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label" htmlFor="local-nome">Nome do local</label>
                <input
                  id="local-nome"
                  type="text"
                  className="input-field"
                  placeholder="Ex.: Sala de Medicação"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  maxLength={LOCAL_MAX_LENGTH}
                  disabled={gravar.isPending}
                  autoFocus
                />
                {modal.local && (
                  <span style={{ display: 'block', marginTop: '6px', fontSize: '12px', color: 'var(--text-muted)' }}>
                    Os chamados já abertos mantêm o nome com que foram gravados.
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setModal(null)} className="btn btn-secondary" disabled={gravar.isPending}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={gravar.isPending}>
                  {gravar.isPending ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
