import { useRef, useState } from 'react';
import {
  ANEXO_EXTENSOES,
  ANEXO_MAX_POR_ENVIO,
  ANEXO_TIPOS_LABEL,
  validarArquivoAnexo,
} from '@helpdesk/shared';

export const formatarTamanho = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const iconeDoTipo = (tipo: string) => {
  if (tipo.startsWith('image/')) return '🖼️';
  if (tipo === 'application/pdf') return '📄';
  if (tipo.includes('sheet') || tipo.includes('excel')) return '📊';
  return '📝';
};

interface Props {
  arquivos: File[];
  onChange: (arquivos: File[]) => void;
  disabled?: boolean;
  /** id do <input type="file"> (usado também pelos testes). */
  inputId: string;
  textoChamada?: string;
}

/**
 * Seleção de até 10 arquivos (ANEXO_MAX_POR_ENVIO), com validação imediata de tipo, tamanho e
 * quantidade. Arquivos inválidos não entram na lista; os motivos aparecem abaixo dela.
 * Selecionar de novo acrescenta à lista (sem repetir o mesmo arquivo).
 */
export function SeletorAnexos({ arquivos, onChange, disabled, inputId, textoChamada }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [erros, setErros] = useState<string[]>([]);

  const acrescentar = (novos: File[]) => {
    const problemas: string[] = [];
    const lista = [...arquivos];
    for (const f of novos) {
      const erro = validarArquivoAnexo(f.type, f.size);
      if (erro) {
        problemas.push(`${f.name}: ${erro}`);
        continue;
      }
      if (lista.some((a) => a.name === f.name && a.size === f.size)) continue;
      if (lista.length >= ANEXO_MAX_POR_ENVIO) {
        problemas.push(`${f.name}: limite de ${ANEXO_MAX_POR_ENVIO} arquivos por envio`);
        continue;
      }
      lista.push(f);
    }
    setErros(problemas);
    onChange(lista);
  };

  const remover = (i: number) => {
    setErros([]);
    onChange(arquivos.filter((_, idx) => idx !== i));
  };

  const cheio = arquivos.length >= ANEXO_MAX_POR_ENVIO;

  return (
    <div>
      {arquivos.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 8px', display: 'grid', gap: '6px' }}>
          {arquivos.map((f, i) => (
            <li
              key={`${f.name}-${f.size}-${i}`}
              style={{
                display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 12px',
                border: '1px solid var(--border-color)', borderRadius: '8px', background: 'var(--primary-tint)',
              }}
            >
              <span style={{ fontSize: '20px' }}>{iconeDoTipo(f.type)}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '14px', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {f.name}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{formatarTamanho(f.size)}</div>
              </div>
              <button
                type="button"
                onClick={() => remover(i)}
                disabled={disabled}
                aria-label={`Remover ${f.name}`}
                title="Remover arquivo"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger-main)', fontSize: '16px', padding: '4px' }}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      {!cheio && (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          onClick={() => !disabled && inputRef.current?.click()}
          onKeyDown={(e) => {
            if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          style={{
            border: `2px dashed ${erros.length ? 'var(--danger-main)' : 'var(--border-color)'}`,
            borderRadius: '8px', padding: arquivos.length ? '12px' : '20px', textAlign: 'center',
            cursor: disabled ? 'not-allowed' : 'pointer', background: 'var(--bg-surface-subtle)',
          }}
        >
          <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: 0 }}>
            📎 {textoChamada ?? (arquivos.length ? 'Adicionar mais arquivos' : 'Clique para selecionar arquivos')}
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '12px', margin: '4px 0 0' }}>
            {ANEXO_TIPOS_LABEL} — até 5 MB cada, até {ANEXO_MAX_POR_ENVIO} arquivos ({arquivos.length}/{ANEXO_MAX_POR_ENVIO})
          </p>
        </div>
      )}

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        multiple
        accept={ANEXO_EXTENSOES}
        disabled={disabled}
        style={{ display: 'none' }}
        onChange={(e) => {
          acrescentar(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />

      {erros.length > 0 && (
        <ul style={{ margin: '6px 0 0', padding: 0, listStyle: 'none' }}>
          {erros.map((m) => (
            <li key={m} style={{ color: 'var(--danger-main)', fontSize: '12px' }}>⚠ {m}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
