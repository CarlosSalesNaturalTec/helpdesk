import React, { useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LOCAL_MAX_LENGTH, LOCAL_MIN_LENGTH, localNomeSchema } from '@helpdesk/shared';
import { getLocais } from '../api/locais.js';
import { semAcento } from '../utils/texto.js';

/** O que o usuário escolheu: um local do cadastro ou "Outro", com a descrição. */
export type LocalEscolhido =
  | { tipo: 'cadastro'; id: number; nome: string }
  | { tipo: 'outro'; texto: string };

export const ROTULO_OUTRO = 'Outro (descrever)';

/** Corpo esperado pela API: `localId` ou `local`. */
export const localParaEnvio = (valor: LocalEscolhido | null): { localId?: number; local?: string } => {
  if (!valor) return {};
  return valor.tipo === 'cadastro' ? { localId: valor.id } : { local: valor.texto };
};

/** Mensagem de recusa, ou `null` quando o local está pronto para envio. */
export const validarLocalEscolhido = (valor: LocalEscolhido | null): string | null => {
  if (!valor) return `Escolha um local da lista ou "${ROTULO_OUTRO}"`;
  if (valor.tipo === 'cadastro') return null;
  const r = localNomeSchema.safeParse(valor.texto);
  return r.success ? null : r.error.issues[0].message;
};

interface SeletorLocalProps {
  /** Unidade cujos locais são oferecidos: a do usuário na abertura, a do chamado na correção. */
  unidadeId?: number;
  valor: LocalEscolhido | null;
  onChange: (valor: LocalEscolhido | null) => void;
  erro?: string | null;
  inputId?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  /** Esc com a lista fechada (a correção usa para cancelar). */
  onEscape?: () => void;
}

/**
 * Lista pesquisável dos locais ativos da Unidade, com "Outro (descrever)" sempre por último
 * (E4, D6). Se a lista não carregar, "Outro" continua disponível e a abertura não é bloqueada.
 */
export const SeletorLocal: React.FC<SeletorLocalProps> = ({
  unidadeId, valor, onChange, erro, inputId, autoFocus, disabled, onEscape,
}) => {
  const idGerado = useId();
  const idCampo = inputId ?? `${idGerado}-campo`;
  const idLista = `${idGerado}-lista`;
  const idErro = `${idGerado}-erro`;
  const descricaoRef = useRef<HTMLInputElement>(null);
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(0);
  /** Texto em digitação; `null` quando o campo mostra a escolha feita. */
  const [busca, setBusca] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['locais', unidadeId],
    queryFn: () => getLocais(unidadeId),
    enabled: !!unidadeId,
  });
  // O servidor ignora a Unidade pedida por quem não é Admin. Quem corrige um chamado de uma
  // Unidade que já não é a sua não pode receber a lista errada: fica só com "Outro".
  const locais = (data ?? []).filter((l) => l.unidadeId === unidadeId);

  const termo = semAcento((busca ?? '').trim());
  const filtrados = termo ? locais.filter((l) => semAcento(l.nome).includes(termo)) : locais;
  const totalOpcoes = filtrados.length + 1; // + "Outro"

  const rotuloEscolha = valor === null ? '' : valor.tipo === 'cadastro' ? valor.nome : ROTULO_OUTRO;

  const abrir = () => {
    if (disabled || aberto) return;
    setAberto(true);
    const atual = valor?.tipo === 'cadastro' ? filtrados.findIndex((l) => l.id === valor.id) : -1;
    setAtivo(Math.max(atual, 0));
  };

  const fechar = () => {
    setAberto(false);
    setBusca(null);
  };

  const escolher = (indice: number) => {
    const local = filtrados[indice];
    if (local) {
      onChange({ tipo: 'cadastro', id: local.id, nome: local.nome });
    } else {
      // O que já foi digitado na busca vira o começo da descrição.
      const texto = (busca ?? '').trim() || (valor?.tipo === 'outro' ? valor.texto : '');
      onChange({ tipo: 'outro', texto: texto.slice(0, LOCAL_MAX_LENGTH) });
      setTimeout(() => descricaoRef.current?.focus(), 0);
    }
    fechar();
  };

  const mover = (indice: number) => {
    setAtivo(indice);
    document.getElementById(`${idLista}-${indice}`)?.scrollIntoView({ block: 'nearest' });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!aberto) return abrir();
      mover((ativo + (e.key === 'ArrowDown' ? 1 : -1) + totalOpcoes) % totalOpcoes);
    } else if (e.key === 'Enter' && aberto) {
      e.preventDefault();
      escolher(ativo);
    } else if (e.key === 'Escape') {
      if (aberto) fechar();
      else onEscape?.();
    }
  };

  const opcao = (indice: number, chave: React.Key, conteudo: React.ReactNode, selecionada: boolean, extra = '') => (
    <li
      key={chave}
      id={`${idLista}-${indice}`}
      role="option"
      aria-selected={selecionada}
      className={`seletor-local-opcao ${indice === ativo ? 'ativa' : ''} ${extra}`}
      // mousedown, e não click: o blur do campo fecharia a lista antes.
      onMouseDown={(e) => { e.preventDefault(); escolher(indice); }}
      onMouseEnter={() => setAtivo(indice)}
    >
      {conteudo}
    </li>
  );

  return (
    <div>
      <div className="seletor-local">
        <input
          id={idCampo}
          type="text"
          role="combobox"
          aria-expanded={aberto}
          aria-controls={idLista}
          aria-autocomplete="list"
          aria-activedescendant={aberto ? `${idLista}-${ativo}` : undefined}
          aria-invalid={!!erro}
          aria-describedby={erro ? idErro : undefined}
          className={`input-field ${erro ? 'input-error' : ''}`}
          placeholder="Busque ou escolha o local"
          value={busca ?? rotuloEscolha}
          onChange={(e) => {
            setBusca(e.target.value);
            setAberto(true);
            setAtivo(0);
            if (valor) onChange(null);
          }}
          onFocus={(e) => e.target.select()}
          onClick={abrir}
          onBlur={fechar}
          onKeyDown={handleKeyDown}
          autoComplete="off"
          autoFocus={autoFocus}
          disabled={disabled}
        />
        <span className="seletor-local-seta" aria-hidden="true">▾</span>
        {aberto && (
          <ul id={idLista} role="listbox" aria-label="Locais" className="seletor-local-lista">
            {isLoading && <li className="seletor-local-aviso">Carregando locais...</li>}
            {isError && <li className="seletor-local-aviso">Não foi possível carregar os locais. Use "Outro".</li>}
            {!isLoading && !isError && filtrados.length === 0 && (
              <li className="seletor-local-aviso">
                {locais.length === 0 ? 'Nenhum local cadastrado nesta Unidade.' : 'Nenhum local encontrado.'}
              </li>
            )}
            {filtrados.map((l, i) => opcao(i, l.id, l.nome, valor?.tipo === 'cadastro' && valor.id === l.id))}
            {opcao(filtrados.length, 'outro', ROTULO_OUTRO, valor?.tipo === 'outro', 'outro')}
          </ul>
        )}
      </div>

      {valor?.tipo === 'outro' && (
        <div style={{ marginTop: '8px' }}>
          <input
            ref={descricaoRef}
            type="text"
            className={`input-field ${erro ? 'input-error' : ''}`}
            aria-label="Descreva o local"
            aria-invalid={!!erro}
            aria-describedby={erro ? idErro : undefined}
            placeholder="Descreva o local. Ex.: Copa do 2º andar"
            value={valor.texto}
            onChange={(e) => onChange({ tipo: 'outro', texto: e.target.value })}
            onKeyDown={(e) => { if (e.key === 'Escape') onEscape?.(); }}
            maxLength={LOCAL_MAX_LENGTH}
            autoComplete="off"
            disabled={disabled}
          />
          <span style={{ display: 'block', marginTop: '4px', fontSize: '12px', color: 'var(--text-muted)' }}>
            {valor.texto.length}/{LOCAL_MAX_LENGTH} caractere(s), mínimo {LOCAL_MIN_LENGTH}
          </span>
        </div>
      )}

      {erro && (
        <span id={idErro} role="alert" style={{ color: 'var(--danger)', fontSize: '12px', marginTop: '4px', display: 'block' }}>
          {erro}
        </span>
      )}
    </div>
  );
};
