import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { AnexoOrigem } from '@helpdesk/shared';
import { adicionarAnexos, removerAnexo, type Anexo } from '../api/tickets.js';
import { SeletorAnexos, formatarTamanho, iconeDoTipo } from './SeletorAnexos.js';

interface Props {
  ticketId: number;
  origem: AnexoOrigem;
  titulo: string;
  anexos: Anexo[];
  usuarioId?: number;
  /** Chamado não fechado: só então há remoção. */
  editavel: boolean;
  /** Pode acrescentar arquivos nesta origem (o servidor confere de novo). */
  podeAdicionar: boolean;
  textoAdicionar: string;
  onAlterado: () => void;
}

const ehImagem = (tipo: string) => tipo.startsWith('image/');

/**
 * Uma seção de anexos do detalhe ("Anexos" da abertura ou "Comprovação" da conclusão).
 * Imagens viram miniaturas que abrem o original em nova aba; PDF abre em nova aba; os demais
 * formatos baixam. Quem enviou um arquivo pode removê-lo enquanto o chamado não estiver fechado.
 */
export function SecaoAnexos({
  ticketId, origem, titulo, anexos, usuarioId, editavel, podeAdicionar, textoAdicionar, onAlterado,
}: Props) {
  const [adicionando, setAdicionando] = useState(false);
  const [selecionados, setSelecionados] = useState<File[]>([]);
  const [confirmarRemocao, setConfirmarRemocao] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const adicionar = useMutation({
    mutationFn: () => adicionarAnexos(ticketId, origem, selecionados),
    onSuccess: () => {
      setSelecionados([]);
      setAdicionando(false);
      setErro(null);
      onAlterado();
    },
    onError: (e: any) => {
      setErro(e.response?.data?.error || 'Não foi possível enviar os arquivos.');
      // Lotes que já subiram aparecem na lista; os arquivos continuam selecionados para nova tentativa.
      onAlterado();
    },
  });

  const remover = useMutation({
    mutationFn: (anexoId: number) => removerAnexo(ticketId, anexoId),
    onSuccess: () => {
      setConfirmarRemocao(null);
      setErro(null);
      onAlterado();
    },
    onError: (e: any) => setErro(e.response?.data?.error || 'Não foi possível remover o anexo.'),
  });

  const secaoId = `secao-anexos-${origem.toLowerCase()}`;

  return (
    <section
      aria-labelledby={`${secaoId}-titulo`}
      data-testid={secaoId}
      style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid var(--border)' }}
    >
      <h3 id={`${secaoId}-titulo`} style={{ color: 'var(--text-muted)', marginBottom: '12px', fontSize: '14px', fontWeight: 500 }}>
        {titulo} {anexos.length > 0 && <span>({anexos.length})</span>}
      </h3>

      {anexos.length === 0 && !adicionando && (
        <p style={{ color: 'var(--text-muted)', fontSize: '13px', margin: '0 0 12px' }}>Nenhum arquivo.</p>
      )}

      {anexos.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '12px', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))' }}>
          {anexos.map((a) => (
            <li
              key={a.id}
              data-testid="anexo-item"
              style={{ border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden', background: 'var(--bg-surface-subtle)', display: 'flex', flexDirection: 'column' }}
            >
              <a
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
                download={ehImagem(a.tipo) || a.tipo === 'application/pdf' ? undefined : a.nome}
                title={a.nome}
                style={{ display: 'block', textDecoration: 'none', color: 'var(--text-main)' }}
              >
                {ehImagem(a.tipo) ? (
                  <img src={a.url} alt={a.nome} loading="lazy" style={{ width: '100%', height: '120px', objectFit: 'cover', display: 'block' }} />
                ) : (
                  <div style={{ height: '120px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '40px' }}>
                    {iconeDoTipo(a.tipo)}
                  </div>
                )}
              </a>
              <div style={{ padding: '8px 10px', fontSize: '12px', display: 'grid', gap: '2px' }}>
                <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={a.nome}>{a.nome}</span>
                <span style={{ color: 'var(--text-muted)' }}>{formatarTamanho(a.tamanho)} · {a.enviadoPor.nome}</span>
                {editavel && a.enviadoPor.id === usuarioId && (
                  confirmarRemocao === a.id ? (
                    <span style={{ display: 'flex', gap: '6px', alignItems: 'center', marginTop: '4px' }}>
                      Remover?
                      <button type="button" className="btn btn-danger" style={{ padding: '2px 8px', fontSize: '12px' }} disabled={remover.isPending} onClick={() => remover.mutate(a.id)}>
                        Sim
                      </button>
                      <button type="button" className="btn btn-secondary" style={{ padding: '2px 8px', fontSize: '12px' }} onClick={() => setConfirmarRemocao(null)}>
                        Não
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Remover ${a.nome}`}
                      onClick={() => setConfirmarRemocao(a.id)}
                      style={{ justifySelf: 'start', background: 'none', border: 'none', padding: 0, marginTop: '4px', cursor: 'pointer', color: 'var(--danger-main)', fontSize: '12px' }}
                    >
                      🗑 Remover
                    </button>
                  )
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {podeAdicionar && !adicionando && (
        <button type="button" className="btn btn-secondary" style={{ marginTop: '12px', fontSize: '13px' }} onClick={() => setAdicionando(true)}>
          {textoAdicionar}
        </button>
      )}

      {podeAdicionar && adicionando && (
        <div style={{ marginTop: '12px', display: 'grid', gap: '8px' }}>
          <SeletorAnexos arquivos={selecionados} onChange={setSelecionados} disabled={adicionar.isPending} inputId={`${secaoId}-input`} />
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ fontSize: '13px' }}
              disabled={selecionados.length === 0 || adicionar.isPending}
              onClick={() => adicionar.mutate()}
            >
              {adicionar.isPending ? 'Enviando...' : 'Enviar arquivos'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ fontSize: '13px' }}
              disabled={adicionar.isPending}
              onClick={() => { setAdicionando(false); setSelecionados([]); setErro(null); }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {erro && <p role="alert" style={{ color: 'var(--danger-main)', fontSize: '13px', marginTop: '8px' }}>⚠ {erro}</p>}
    </section>
  );
}
