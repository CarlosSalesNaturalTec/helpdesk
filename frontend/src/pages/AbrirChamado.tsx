import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createTicket, getNiveisUrgencia, getLocais } from '../api/tickets.js';
import { apiClient } from '../api/client.js';
import { createTicketSchema, URGENCIA_A_CLASSIFICAR_LABEL } from '@helpdesk/shared';
import { useAuth } from '../context/AuthContext.js';
import { Link } from 'react-router-dom';
import { useCodigoFalhaReferencia } from '../lib/falhaReferencia.js';
import { SeletorAnexos } from '../components/SeletorAnexos.js';


/**
 * Ocupa o lugar do seletor quando a sua lista de referência não pôde ser carregada.
 * Mantém o erro visível e recuperável sem recarregar a página (design D1).
 */
const ListaIndisponivel: React.FC<{ nome: string; codigo: string | null; onRetry: () => void }> = ({ nome, codigo, onRetry }) => (
  <div
    style={{
      border: '1px solid var(--danger-main)',
      borderRadius: '8px',
      padding: '12px 16px',
      background: 'var(--bg-surface-subtle)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '12px',
      flexWrap: 'wrap',
    }}
  >
    <span style={{ fontSize: '13px', color: 'var(--danger-main)' }}>
      ⚠ Não foi possível carregar a lista de {nome}.
      {codigo && (
        <>
          {' '}Se persistir, informe à T.I. o código <strong style={{ fontFamily: 'monospace', letterSpacing: '1px' }}>{codigo}</strong>.
        </>
      )}
    </span>
    <button type="button" className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '13px' }} onClick={onRetry}>
      Tentar novamente
    </button>
  </div>
);

export const AbrirChamado: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [local, setLocal] = useState('');
  const [descricao, setDescricao] = useState('');
  const [sectorId, setSectorId] = useState<number | ''>('');
  const [problemTypeId, setProblemTypeId] = useState<number | ''>('');
  const [urgencia, setUrgencia] = useState('');

  // Anexos (até 10; enviados em lotes pela camada de API — design da E2, D9)
  const [anexos, setAnexos] = useState<File[]>([]);

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<{ numero: string; id: number; anexosNaoEnviados: string[] } | null>(null);

  // Queries para os dropdowns
  const sectorsQuery = useQuery({
    queryKey: ['sectors', 'ativos'],
    queryFn: async () => {
      const res = await apiClient.get<any[]>('/api/sectors');
      return res.data.filter((s: any) => s.ativo);
    },
  });
  const { data: sectors, isLoading: loadingSectors, isError: errorSectors, refetch: refetchSectors } = sectorsQuery;
  const codigoFalhaSectors = useCodigoFalhaReferencia('sectors', sectorsQuery);

  const problemTypesQuery = useQuery({
    queryKey: ['problemTypes'],
    queryFn: async () => {
      const res = await apiClient.get<any[]>('/api/problem-types');
      return res.data.filter((pt: any) => pt.ativo);
    },
  });
  const { data: allProblemTypes, isLoading: loadingTipos, isError: errorTipos, refetch: refetchTipos } = problemTypesQuery;
  const codigoFalhaProblemTypes = useCodigoFalhaReferencia('problemTypes', problemTypesQuery);

  const filteredProblemTypes = allProblemTypes?.filter(pt => pt.sectorId === sectorId) || [];

  // O Solicitante não escolhe a urgência: o chamado dele nasce "A classificar" e a equipe
  // classifica (MEL-01). Para os demais perfis o campo é opcional.
  const podeInformarUrgencia = user?.role !== 'SOLICITANTE';

  const niveisUrgenciaQuery = useQuery({
    queryKey: ['niveisUrgencia'],
    queryFn: getNiveisUrgencia,
    enabled: podeInformarUrgencia,
  });
  const { data: niveisUrgencia, isLoading: loadingUrgencias, isError: errorUrgencias, refetch: refetchUrgencias } = niveisUrgenciaQuery;
  const codigoFalhaNiveisUrgencia = useCodigoFalhaReferencia('niveisUrgencia', niveisUrgenciaQuery);

  // Sugestões de local: conveniência, não pré-requisito. Se a consulta falhar, o
  // <datalist> fica vazio e o campo segue sendo um texto livre comum — por isso
  // `locais` não entra em `referenciasIndisponiveis`.
  const { data: locais } = useQuery({
    queryKey: ['locais'],
    queryFn: () => getLocais(),
  });

  // Os dados de referência precisam estar presentes para que o formulário seja utilizável.
  const referenciasIndisponiveis = !sectors || !allProblemTypes || (podeInformarUrgencia && !niveisUrgencia);

  // Mutation de criação
  const createMutation = useMutation({
    mutationFn: createTicket,
    onSuccess: (data) => {
      setSuccessData({ numero: data.numero, id: data.id, anexosNaoEnviados: data.anexosNaoEnviados.map((f) => f.name) });
      // Um local novo passa a valer como sugestão já na abertura seguinte, inclusive
      // no "Abrir Outro Chamado", que não desmonta a página.
      queryClient.invalidateQueries({ queryKey: ['locais'] });
      // Resetar form
      setLocal('');
      setDescricao('');
      setSectorId('');
      setProblemTypeId('');
      setUrgencia('');
      setAnexos([]);
      setValidationErrors({});
      setSubmitError(null);
    },
    onError: (error: any) => {
      const errMsg = error.response?.data?.error || 'Ocorreu um erro ao enviar o chamado.';
      setSubmitError(errMsg);
    },
  });

  const handleSubmit =(e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setValidationErrors({});

    const formData = {
      local,
      descricao,
      sectorId: sectorId as any,
      problemTypeId: problemTypeId as any,
      urgencia: (podeInformarUrgencia && urgencia ? urgencia : undefined) as any,
    };

    // Validação Zod no frontend
    const result = createTicketSchema.safeParse(formData);
    if (!result.success) {
      const errorsMap: Record<string, string> = {};
      result.error.issues.forEach((issue: any) => {
        const path = issue.path[0] as string;
        errorsMap[path] = issue.message;
      });
      setValidationErrors(errorsMap);
      return;
    }

    createMutation.mutate({
      ...formData,
      anexos,
    });
  };

  if (successData) {
    return (
      <main className="main-content" style={{ maxWidth: '600px', margin: '40px auto', width: '100%' }}>
        <div className="glass-panel" style={{ padding: '40px', textAlign: 'center' }}>
          <div style={{ fontSize: '64px', marginBottom: '20px', color: 'var(--success-main)' }}>✓</div>
          <h2 style={{ fontSize: '28px', marginBottom: '12px' }}>Chamado Aberto com Sucesso!</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '16px' }}>
            O seu chamado foi registrado no sistema sob o número:
          </p>
          <div style={{
            fontSize: '32px',
            fontWeight: 'bold',
            padding: '16px',
            backgroundColor: 'var(--bg-surface-subtle)',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            color: 'var(--primary-main)',
            fontFamily: 'monospace',
            marginBottom: '32px'
          }}>
            #{successData.numero}
          </div>
          {successData.anexosNaoEnviados.length > 0 && (
            <div role="alert" style={{ textAlign: 'left', marginBottom: '24px', padding: '12px 16px', borderRadius: '8px', border: '1px solid var(--warning-main, #d97706)', background: 'var(--bg-surface-subtle)', fontSize: '14px' }}>
              <strong>Alguns anexos não foram enviados:</strong>
              <ul style={{ margin: '8px 0', paddingLeft: '20px' }}>
                {successData.anexosNaoEnviados.map((n) => <li key={n}>{n}</li>)}
              </ul>
              O chamado foi registrado. Abra-o e use <strong>+ Adicionar anexos</strong> para enviá-los de novo.
            </div>
          )}
          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
            <Link to={`/chamados/${successData.id}`} className="btn btn-primary">
              Visualizar Chamado
            </Link>
            <button onClick={() => setSuccessData(null)} className="btn btn-secondary">
              Abrir Outro Chamado
            </button>
          </div>
        </div>
      </main>
    );
  }

  const isLocalValid = local.trim().length >= 2 && local.trim().length <= 60;
  const isDescricaoValid = descricao.length >= 10 && descricao.length <= 2000;

  return (
    <main className="main-content" style={{ maxWidth: '800px', margin: '40px auto', width: '100%' }}>
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ fontSize: '32px', marginBottom: '8px' }}>Abrir Novo Chamado</h1>
        <p style={{ color: 'var(--text-muted)' }}>
          Preencha os campos abaixo detalhando o incidente ou solicitação.
        </p>
      </div>

      {submitError && (
        <div className="alert alert-danger" style={{ marginBottom: '24px' }}>
          {submitError}
        </div>
      )}

      <div className="glass-panel" style={{ padding: '32px' }}>
        {/* Dados do Solicitante (Read-only) */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '16px',
          paddingBottom: '24px',
          marginBottom: '24px',
          borderBottom: '1px solid var(--border-color)',
          fontSize: '14px'
        }}>
          <div>
            <span style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Solicitante</span>
            <strong style={{ color: 'var(--text-main)' }}>{user?.nome}</strong>
          </div>
          <div>
            <span style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>E-mail</span>
            <strong style={{ color: 'var(--text-main)' }}>{user?.email}</strong>
          </div>
          <div>
            <span style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Unidade Vinculada</span>
            <strong style={{ color: 'var(--text-main)' }}>{user?.unidadeNome}</strong>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Local do problema — texto livre com sugestões da própria Unidade */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <label className="form-label" htmlFor="local-input">Onde está o problema?</label>
              <span style={{
                fontSize: '12px',
                color: local.length === 0 ? 'var(--text-muted)' : isLocalValid ? 'var(--success-main)' : 'var(--danger-main)'
              }}>
                {local.length}/60 caractere(s) {local.length > 0 && !isLocalValid && '(Mínimo 2)'}
              </span>
            </div>
            <input
              id="local-input"
              type="text"
              list="locais-sugeridos"
              className={`input-field ${validationErrors.local ? 'input-error' : ''}`}
              placeholder="Ex.: Recepção, Sala de Medicação"
              value={local}
              onChange={(e) => setLocal(e.target.value)}
              maxLength={60}
              autoComplete="off"
            />
            <datalist id="locais-sugeridos">
              {locais?.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
            {validationErrors.local && (
              <span className="error-message" style={{ color: 'var(--danger-main)', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                {validationErrors.local}
              </span>
            )}
          </div>

          <div className="grid-1-1">
            {/* Setor */}
            <div className="form-group">
              <label className="form-label">Tipo de Ocorrência</label>
              {errorSectors ? (
                <ListaIndisponivel nome="Tipos de Ocorrência" codigo={codigoFalhaSectors} onRetry={() => refetchSectors()} />
              ) : (
                <select
                  className={`input-field ${validationErrors.sectorId ? 'input-error' : ''}`}
                  value={sectorId}
                  onChange={(e) => {
                    setSectorId(e.target.value ? Number(e.target.value) : '');
                    setProblemTypeId('');
                  }}
                  disabled={loadingSectors}
                >
                  <option value="">{loadingSectors ? 'Carregando...' : 'Selecione o tipo de ocorrência...'}</option>
                  {sectors?.map((sector) => (
                    <option key={sector.id} value={sector.id}>
                      {sector.nome}
                    </option>
                  ))}
                </select>
              )}
              {validationErrors.sectorId && (
                <span className="error-message" style={{ color: 'var(--danger-main)', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                  {validationErrors.sectorId}
                </span>
              )}
            </div>

            {/* Tipo de Problema */}
            <div className="form-group">
              <label className="form-label">Tipo de Problema</label>
              {errorTipos ? (
                <ListaIndisponivel nome="Tipos de Problema" codigo={codigoFalhaProblemTypes} onRetry={() => refetchTipos()} />
              ) : (
                <select
                  className={`input-field ${validationErrors.problemTypeId ? 'input-error' : ''}`}
                  value={problemTypeId}
                  onChange={(e) => setProblemTypeId(e.target.value ? Number(e.target.value) : '')}
                  disabled={!sectorId || loadingTipos}
                >
                  <option value="">{loadingTipos ? 'Carregando...' : 'Selecione o problema...'}</option>
                  {filteredProblemTypes.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.nome}
                    </option>
                  ))}
                </select>
              )}
              {validationErrors.problemTypeId && (
                <span className="error-message" style={{ color: 'var(--danger-main)', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                  {validationErrors.problemTypeId}
                </span>
              )}
            </div>

            {/* Urgência: só para quem não é Solicitante, e opcional (MEL-01) */}
            {podeInformarUrgencia && (
            <div className="form-group">
              <label className="form-label">Nível de Urgência <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(opcional)</span></label>
              {errorUrgencias ? (
                <ListaIndisponivel nome="níveis de urgência" codigo={codigoFalhaNiveisUrgencia} onRetry={() => refetchUrgencias()} />
              ) : (
                <select
                  className={`input-field ${validationErrors.urgencia ? 'input-error' : ''}`}
                  value={urgencia}
                  onChange={(e) => setUrgencia(e.target.value)}
                  disabled={loadingUrgencias}
                >
                  <option value="">{loadingUrgencias ? 'Carregando...' : URGENCIA_A_CLASSIFICAR_LABEL}</option>
                  {niveisUrgencia?.map((nivel) => (
                    <option key={nivel.value} value={nivel.value}>
                      {nivel.label}
                    </option>
                  ))}
                </select>
              )}
              {validationErrors.urgencia && (
                <span className="error-message" style={{ color: 'var(--danger-main)', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                  {validationErrors.urgencia}
                </span>
              )}
            </div>
            )}
          </div>

          {/* Descrição */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <label className="form-label">Descrição Detalhada</label>
              <span style={{
                fontSize: '12px',
                color: descricao.length === 0 ? 'var(--text-muted)' : isDescricaoValid ? 'var(--success-main)' : 'var(--danger-main)'
              }}>
                {descricao.length}/2000 caractere(s) {descricao.length > 0 && !isDescricaoValid && '(Mínimo 10)'}
              </span>
            </div>
            <textarea
              className={`input-field ${validationErrors.descricao ? 'input-error' : ''}`}
              style={{ minHeight: '160px', resize: 'vertical' }}
              placeholder="Forneça o máximo de detalhes possível, incluindo mensagens de erro ou passos para reproduzir o problema."
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              maxLength={2000}
            ></textarea>
            {validationErrors.descricao && (
              <span className="error-message" style={{ color: 'var(--danger-main)', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                {validationErrors.descricao}
              </span>
            )}
          </div>

          {/* Anexos (opcionais) */}
          <div className="form-group" style={{ marginTop: '8px' }}>
            <label className="form-label" htmlFor="anexo-input">
              Anexos <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(opcional)</span>
            </label>
            <SeletorAnexos arquivos={anexos} onChange={setAnexos} disabled={createMutation.isPending} inputId="anexo-input" />
          </div>

          {referenciasIndisponiveis && !createMutation.isPending && (
            <span style={{ display: 'block', marginTop: '24px', fontSize: '13px', color: 'var(--text-muted)' }}>
              O envio fica bloqueado enquanto as listas de Tipo de Ocorrência, Tipo de Problema
              {podeInformarUrgencia ? ' e Nível de Urgência' : ''} não forem carregadas.
            </span>
          )}

          <div style={{ display: 'flex', gap: '16px', marginTop: referenciasIndisponiveis ? '12px' : '32px' }}>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ flexGrow: 1 }}
              disabled={createMutation.isPending || referenciasIndisponiveis}
            >
              {createMutation.isPending ? 'Enviando chamado...' : 'Enviar Chamado'}
            </button>
            <Link to="/chamados" className="btn btn-secondary">
              Cancelar
            </Link>
          </div>
        </form>
      </div>
    </main>
  );
};
