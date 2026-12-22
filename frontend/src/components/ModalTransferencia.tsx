import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { MAX_TRANSFERENCIA_OBSERVACAO_LENGTH } from '@helpdesk/shared';
import { apiClient } from '../api/client.js';
import { getTransferDestinos, transferirChamado, type Ticket, type TransferenciaResultado } from '../api/tickets.js';

interface Opcao { id: number; nome: string }
interface OpcaoAtiva extends Opcao { ativo: boolean }
interface TipoProblema extends OpcaoAtiva { sectorId: number }

interface ModalTransferenciaProps {
  ticket: Ticket;
  /** Quem abriu o chamado não perde o acesso ao transferi-lo; o Admin também não. */
  mantemAcesso: boolean;
  onFechar: () => void;
  onTransferido: (resultado: TransferenciaResultado) => void;
}

const lista = async <T,>(url: string) => (await apiClient.get<T[]>(url)).data;

/**
 * Transferência para a fila de outro Tipo de Ocorrência e/ou Unidade (MEL-04). Avisa que a
 * equipe atual deixa de ver o chamado e se o destino não tem equipe; o segundo aviso não impede
 * a transferência (design D7).
 */
export const ModalTransferencia: React.FC<ModalTransferenciaProps> = ({ ticket, mantemAcesso, onFechar, onTransferido }) => {
  const [unidadeId, setUnidadeId] = useState(ticket.unidadeId);
  const [sectorId, setSectorId] = useState<number | ''>('');
  const [problemTypeId, setProblemTypeId] = useState<number | ''>('');
  const [observacao, setObservacao] = useState('');

  const unidades = useQuery({ queryKey: ['unidades'], queryFn: () => lista<Opcao>('/api/unidades') });
  const setores = useQuery({ queryKey: ['sectors', 'transferencia'], queryFn: () => lista<OpcaoAtiva>('/api/sectors') });
  const tipos = useQuery({ queryKey: ['problemTypes', 'transferencia'], queryFn: () => lista<TipoProblema>('/api/problem-types') });
  // Só alimenta um aviso: se falhar, a transferência segue possível, sem ele.
  const destinos = useQuery({ queryKey: ['transferDestinos', ticket.id], queryFn: () => getTransferDestinos(ticket.id) });

  const setoresAtivos = (setores.data ?? []).filter((s) => s.ativo);
  const tiposDoSetor = (tipos.data ?? []).filter((t) => t.ativo && t.sectorId === sectorId);
  const listasFalharam = unidades.isError || setores.isError || tipos.isError;

  const mesmoDestino = unidadeId === ticket.unidadeId && sectorId === ticket.sectorId;
  const semEquipe =
    sectorId !== '' && !mesmoDestino && !!destinos.data &&
    !destinos.data.some((d) => d.unidadeId === unidadeId && d.sectorId === sectorId);

  const mutation = useMutation({
    mutationFn: () =>
      transferirChamado(ticket.id, {
        unidadeId,
        sectorId: Number(sectorId),
        problemTypeId: Number(problemTypeId),
        observacao: observacao.trim() || undefined,
      }),
    onSuccess: onTransferido,
  });
  const erro = mutation.isError
    ? (mutation.error as any).response?.data?.error || 'Não foi possível transferir o chamado.'
    : null;

  const escolherSetor = (valor: string) => {
    const novo = valor === '' ? '' : Number(valor);
    setSectorId(novo);
    // Na mesma área (muda só a Unidade), o Tipo de Problema atual continua valendo.
    const atual = (tipos.data ?? []).find((t) => t.id === ticket.problemTypeId && t.ativo);
    setProblemTypeId(novo === ticket.sectorId && atual ? atual.id : '');
  };

  return (
    <div className="modal-overlay">
      <div className="glass-panel modal-content" role="dialog" aria-modal="true" aria-labelledby="titulo-transferencia">
        <h3 id="titulo-transferencia" style={{ fontSize: '20px', marginBottom: '16px' }}>Transferir Chamado</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '20px' }}>
          O chamado volta a <strong>Aberto</strong>, sem técnico, na fila do destino. A equipe de{' '}
          <strong>{ticket.sector?.nome}</strong> ({ticket.unidade.nome}) deixa de atendê-lo
          {mantemAcesso ? '.' : ' e você pode deixar de vê-lo.'} Quem abriu continua acompanhando.
        </p>

        {listasFalharam && (
          <div className="alert alert-danger" role="alert">
            Não foi possível carregar os destinos. Feche e tente de novo.
          </div>
        )}

        <form onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}>
          <div className="form-group">
            <label className="form-label" htmlFor="transf-unidade">Unidade de destino</label>
            <select id="transf-unidade" className="input-field" value={unidadeId} onChange={(e) => setUnidadeId(Number(e.target.value))} required>
              {(unidades.data ?? [ticket.unidade]).map((u) => (
                <option key={u.id} value={u.id}>{u.nome}{u.id === ticket.unidadeId ? ' (atual)' : ''}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="transf-setor">Tipo de Ocorrência de destino</label>
            <select id="transf-setor" className="input-field" value={sectorId} onChange={(e) => escolherSetor(e.target.value)} required>
              <option value="">Selecione...</option>
              {setoresAtivos.map((s) => (
                <option key={s.id} value={s.id}>{s.nome}{s.id === ticket.sectorId ? ' (atual)' : ''}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="transf-tipo">Tipo de Problema</label>
            <select
              id="transf-tipo"
              className="input-field"
              value={problemTypeId}
              onChange={(e) => setProblemTypeId(e.target.value === '' ? '' : Number(e.target.value))}
              disabled={sectorId === ''}
              required
            >
              <option value="">{sectorId === '' ? 'Escolha antes o Tipo de Ocorrência' : 'Selecione...'}</option>
              {tiposDoSetor.map((t) => (
                <option key={t.id} value={t.id}>{t.nome}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="transf-obs">
              Observação <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(opcional; quem abriu o chamado também a vê)</span>
            </label>
            <textarea
              id="transf-obs"
              className="input-field"
              style={{ minHeight: '80px', resize: 'vertical' }}
              placeholder="Ex.: É vazamento no teto, não defeito no computador."
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              maxLength={MAX_TRANSFERENCIA_OBSERVACAO_LENGTH}
            />
          </div>

          {mesmoDestino && (
            <p role="status" style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
              O chamado já está nesta Unidade e neste Tipo de Ocorrência. Mude ao menos um deles.
            </p>
          )}
          {semEquipe && (
            <p role="status" style={{ padding: '10px 12px', background: 'var(--hue-amber-bg)', borderLeft: '3px solid var(--warning)', borderRadius: '6px', fontSize: '13px' }}>
              ⚠ Nenhum Técnico ou Gestor ativo atende este Tipo de Ocorrência nesta Unidade. Só o Diretor de lá e o
              Administrador verão o chamado até haver equipe.
            </p>
          )}
          {erro && <p role="alert" style={{ color: 'var(--danger-main)', fontSize: '13px' }}>⚠ {erro}</p>}

          <div style={{ display: 'flex', gap: '12px', marginTop: '24px', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={onFechar} disabled={mutation.isPending}>Cancelar</button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={sectorId === '' || problemTypeId === '' || mesmoDestino || mutation.isPending}
            >
              {mutation.isPending ? 'Transferindo...' : 'Transferir'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
