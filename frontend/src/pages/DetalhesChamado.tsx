import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getTicket,
  getTicketHistory,
  assignTicket,
  reassignTicket,
  getReassignCandidates,
  updateTicketStatus,
  closeTicket,
  adminCloseTicket,
  reopenTicket,
  adicionarAnexos,
  updateTicketLocal,
  classificarUrgencia,
  getRazoesPendencia,
} from '../api/tickets.js';
import {
  STATUS_LABELS,
  STATUS_BADGE_CLASSES,
  statusLabel,
  statusBadgeClass,
  MAX_PENDENCIA_MOTIVO_LENGTH,
  NivelUrgenciaEnum,
  URGENCIA_LABELS,
  urgenciaLabel,
  urgenciaBadgeClass,
  validarHoraResolucao,
  formatarDataHora,
  STATUS_TRANSFERIVEIS,
  STATUS_NA_FILA,
} from '@helpdesk/shared';
import type { NivelUrgenciaType, UpdateTicketLocalInput } from '@helpdesk/shared';
import { useAuth } from '../context/AuthContext.js';
import { StarRating } from '../components/StarRating.js';
import { apiClient } from '../api/client.js';
import { SeletorAnexos } from '../components/SeletorAnexos.js';
import { SeletorLocal, localParaEnvio, validarLocalEscolhido, type LocalEscolhido } from '../components/SeletorLocal.js';
import { ModalTransferencia } from '../components/ModalTransferencia.js';
import { SecaoAnexos } from '../components/SecaoAnexos.js';

/** Data no formato do `<input type="datetime-local">`, na hora local do aparelho. */
function paraDatetimeLocal(data: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}T${p(data.getHours())}:${p(data.getMinutes())}`;
}

/** "10:40" no mesmo dia; "20/12/2026 10:40" quando o dia muda em relação à referência. */
function horaCurta(data: Date, referencia: Date): string {
  const mesmoDia = data.toDateString() === referencia.toDateString();
  return data.toLocaleString('pt-BR', mesmoDia
    ? { hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const DetalhesChamado: React.FC = () => {
  const { id: paramId } = useParams<{ id: string }>();
  const id = parseInt(paramId || '0', 10);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // Modais
  const [showReassignModal, setShowReassignModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [showStatusModal, setShowStatusModal] = useState<'AGUARDANDO' | 'RESOLVIDO' | null>(null);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [showAdminCloseModal, setShowAdminCloseModal] = useState(false);
  const [showReopenModal, setShowReopenModal] = useState(false);

  // Form states dos modais
  const [selectedTecnicoId, setSelectedTecnicoId] = useState<number | ''>('');
  const [statusMessage, setStatusMessage] = useState('');
  const [statusSolution, setStatusSolution] = useState('');
  const [satisfactionRating, setSatisfactionRating] = useState(0);
  const [closeReason, setCloseReason] = useState('');
  const [reopenReason, setReopenReason] = useState('');

  const [messageText, setMessageText] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  // Correção do local: edição embutida no próprio campo, com erro exibido ali mesmo
  const [editingLocal, setEditingLocal] = useState(false);
  const [localDraft, setLocalDraft] = useState<LocalEscolhido | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  // Comprovação escolhida no modal "Marcar como Resolvido" (MEL-05)
  const [comprovacao, setComprovacao] = useState<File[]>([]);
  // Data/Hora de Resolução (E3): nasce com a hora em que o modal abre. Enquanto o Técnico não
  // a altera, nada é enviado e o servidor usa a hora do registro (design, D3).
  const [horaResolucao, setHoraResolucao] = useState('');
  const [horaResolucaoEditada, setHoraResolucaoEditada] = useState(false);
  const [erroResolucao, setErroResolucao] = useState<string | null>(null);

  // Queries
  const { data: ticket, isLoading: loadingTicket, isError: ticketError } = useQuery({
    queryKey: ['ticket', id],
    queryFn: () => getTicket(id),
    enabled: id > 0,
  });

  const { data: history, isLoading: loadingHistory } = useQuery({
    queryKey: ['ticketHistory', id],
    queryFn: () => getTicketHistory(id),
    enabled: id > 0,
  });

  // Destinatários do modal de reatribuição: endpoint dedicado ao chamado, que já
  // devolve apenas Técnicos e Gestores ativos da Unidade e do Tipo de Ocorrência
  // do chamado — sem filtrar a listagem de gestão de usuários no cliente.
  const { data: tecnicosDisponiveis = [] } = useQuery({
    queryKey: ['reassignCandidates', id],
    queryFn: () => getReassignCandidates(id),
    enabled: showReassignModal && id > 0 && ['ADMIN', 'GESTOR', 'DIRETOR'].includes(user?.role || ''),
  });

  // Sugestões da Razão da Pendência: as razões já registradas no escopo do usuário, cujo
  // eixo é o Tipo de Ocorrência. São conveniência, não pré-requisito — se a consulta
  // falhar, o <datalist> fica vazio e o campo segue sendo texto livre comum, sem mensagem
  // de erro e sem bloquear a pendência (mesma postura das sugestões de local em
  // AbrirChamado). Só é buscada quando o modal de pendência abre.
  const { data: razoesPendencia = [] } = useQuery({
    queryKey: ['razoesPendencia', ticket?.sectorId],
    // As razões do Tipo de Ocorrência **do chamado**, que para um Admin colocando em
    // pendência o chamado de outra área não são as de toda a rede. O parâmetro só é
    // honrado para o Admin; para os demais papéis o escopo do servidor já é o próprio,
    // e enviá-lo não amplia nada. Mesma razão pela qual a correção de local consulta
    // pela Unidade do chamado: é contra essa área que o servidor resolve a grafia.
    queryFn: () => getRazoesPendencia(ticket?.sectorId),
    enabled: showStatusModal === 'AGUARDANDO',
  });

  // Mutations
  const invalidateQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['ticket', id] });
    queryClient.invalidateQueries({ queryKey: ['ticketHistory', id] });
    setActionError(null);
  };

  const assignMutation = useMutation({
    mutationFn: () => assignTicket(id),
    onSuccess: invalidateQueries,
    onError: (err: any) => setActionError(err.response?.data?.error || 'Erro ao assumir chamado.'),
  });

  const reassignMutation = useMutation({
    mutationFn: (tecnicoId: number) => reassignTicket(id, { tecnicoId }),
    onSuccess: () => {
      setShowReassignModal(false);
      setSelectedTecnicoId('');
      invalidateQueries();
    },
    onError: (err: any) => setActionError(err.response?.data?.error || 'Erro ao reatribuir chamado.'),
  });

  const statusMutation = useMutation({
    mutationFn: (data: { status: any; mensagem?: string; solucao?: string }) => updateTicketStatus(id, data),
    onSuccess: () => {
      setShowStatusModal(null);
      setStatusMessage('');
      setStatusSolution('');
      invalidateQueries();
    },
    onError: (err: any) => setActionError(err.response?.data?.error || 'Erro ao alterar status.'),
  });

  const closeMutation = useMutation({
    mutationFn: (nota: number) => closeTicket(id, { nota }),
    onSuccess: () => {
      setShowCloseModal(false);
      setSatisfactionRating(0);
      invalidateQueries();
    },
    onError: (err: any) => setActionError(err.response?.data?.error || 'Erro ao fechar chamado.'),
  });

  const adminCloseMutation = useMutation({
    mutationFn: (motivo: string) => adminCloseTicket(id, { motivo }),
    onSuccess: () => {
      setShowAdminCloseModal(false);
      setCloseReason('');
      invalidateQueries();
    },
    onError: (err: any) => setActionError(err.response?.data?.error || 'Erro no fechamento administrativo.'),
  });

  const reopenMutation = useMutation({
    mutationFn: (motivo: string) => reopenTicket(id, { motivo }),
    onSuccess: () => {
      setShowReopenModal(false);
      setReopenReason('');
      invalidateQueries();
    },
    onError: (err: any) => setActionError(err.response?.data?.error || 'Erro ao reabrir chamado.'),
  });

  const sendMessageMutation = useMutation({
    mutationFn: (content: string) => apiClient.post(`/api/tickets/${id}/messages`, { content }),
    onSuccess: () => {
      setMessageText('');
      invalidateQueries();
    },
    onError: (err: any) => setActionError(err.response?.data?.error || 'Erro ao enviar mensagem.'),
  });

  const urgenciaMutation = useMutation({
    mutationFn: (urgencia: NivelUrgenciaType) => classificarUrgencia(id, urgencia),
    onSuccess: invalidateQueries,
    onError: (err: any) => {
      const detalhe = err.response?.data?.error;
      setActionError(typeof detalhe === 'string' ? detalhe : 'Erro ao classificar a urgência.');
    },
  });

  const localMutation = useMutation({
    mutationFn: (novoLocal: UpdateTicketLocalInput) => updateTicketLocal(id, novoLocal),
    onSuccess: () => {
      setEditingLocal(false);
      setLocalError(null);
      invalidateQueries();
    },
    onError: (err: any) => {
      const detalhe = err.response?.data?.error;
      setLocalError(
        typeof detalhe === 'string' ? detalhe : 'Erro ao corrigir o local do chamado.'
      );
    },
  });

  const handleSubmitLocal = () => {
    const erro = validarLocalEscolhido(localDraft);
    if (erro) {
      setLocalError(erro);
      return;
    }
    // Nada mudou: fecha sem consultar o servidor, que recusaria um local já inativado.
    if (localDraft?.tipo === 'cadastro' && localDraft.id === ticket?.localId && localDraft.nome === ticket?.local) {
      cancelEditingLocal();
      return;
    }
    setLocalError(null);
    localMutation.mutate(localParaEnvio(localDraft));
  };

  const startEditingLocal = () => {
    setLocalDraft(
      !ticket?.local
        ? null
        : ticket.localId
          ? { tipo: 'cadastro', id: ticket.localId, nome: ticket.local }
          : { tipo: 'outro', texto: ticket.local },
    );
    setLocalError(null);
    setEditingLocal(true);
  };

  const cancelEditingLocal = () => {
    setEditingLocal(false);
    setLocalError(null);
  };

  // Resolver com comprovação: os arquivos sobem antes da mudança de status. Se o envio falhar,
  // o chamado não é resolvido e o modal continua aberto (design da E2, D5). Arquivos que já
  // subiram saem da seleção, para a nova tentativa não reenviá-los.
  // Início do atendimento atual: piso da hora de resolução (mesma regra do servidor,
  // `lib/resolucao.ts`). A última atribuição ou retomada para Em Andamento; senão, a abertura.
  const inicioAtendimento = (() => {
    const marcos = (history ?? []).filter(
      (h: any) => h.type === 'ATRIBUICAO' || (h.type === 'MUDANCA_STATUS' && h.content?.to === 'EM_ANDAMENTO'),
    );
    const ultimo = marcos.reduce<string | null>((acc, h: any) => (!acc || h.criadoEm > acc ? h.criadoEm : acc), null);
    return new Date(ultimo ?? ticket?.criadoEm ?? 0);
  })();

  const abrirResolucao = () => {
    setHoraResolucao(paraDatetimeLocal(new Date()));
    setHoraResolucaoEditada(false);
    setShowStatusModal('RESOLVIDO');
  };

  const resolverMutation = useMutation({
    mutationFn: async () => {
      // Valida a hora antes de subir a comprovação: um horário recusado depois do envio
      // deixaria arquivos num chamado que não foi resolvido (design, D6).
      let resolvidoEm: string | undefined;
      if (horaResolucaoEditada) {
        const informada = new Date(horaResolucao);
        const erro = validarHoraResolucao(informada, inicioAtendimento);
        if (erro) throw new Error(erro);
        resolvidoEm = informada.toISOString();
      }
      if (comprovacao.length > 0) {
        await adicionarAnexos(id, 'CONCLUSAO', comprovacao);
        setComprovacao([]);
      }
      return updateTicketStatus(id, { status: 'RESOLVIDO', solucao: statusSolution, resolvidoEm });
    },
    onSuccess: () => {
      setShowStatusModal(null);
      setStatusSolution('');
      setErroResolucao(null);
      invalidateQueries();
    },
    onError: (err: any) => {
      setErroResolucao(err.response?.data?.error || err.message || 'Não foi possível resolver o chamado.');
      invalidateQueries();
    },
  });

  if (loadingTicket) {
    return (
      <div style={{ padding: '40px', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-muted)' }}>Carregando detalhes do chamado...</p>
      </div>
    );
  }

  if (ticketError || !ticket) {
    return (
      <div style={{ maxWidth: '800px', margin: '40px auto', padding: '0 20px' }}>
        <div className="alert alert-danger">Chamado não encontrado ou acesso negado.</div>
        <Link to="/chamados" className="btn btn-secondary">
          Voltar para Lista
        </Link>
      </div>
    );
  }

  const formatData = (dataStr: string) => {
    return new Date(dataStr).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Regras de Visualização das Ações
  const isStaff = ['TECNICO', 'GESTOR', 'DIRETOR'].includes(user?.role || '');
  const isAdmin = user?.role === 'ADMIN';
  const isGestorOuDiretor = ['GESTOR', 'DIRETOR'].includes(user?.role || '');
  const belongsToSameUnit = ticket.unidadeId === user?.unidadeId;
  // Espelha inRoleScope() do servidor: quem abriu o chamado o vê mesmo fora do seu escopo
  // (MEL-06), mas as ações de atendimento continuam valendo só dentro dele.
  const isAuthor = ticket.solicitanteId === user?.id;
  const inScope = isAdmin || (isStaff && belongsToSameUnit && (user?.role === 'DIRETOR' || ticket.sectorId === user?.sectorId));

  const canAssign = isStaff && inScope && (ticket.status === 'ABERTO' || ticket.status === 'REABERTO');
  const canReassign = (isAdmin || (isGestorOuDiretor && inScope)) && ticket.status !== 'FECHADO';
  // Transferência (MEL-04), espelho de podeTransferir() do servidor: o Técnico, o chamado que
  // atende ou o que está na fila; Gestor, Diretor e Admin, os do seu escopo.
  const canTransfer =
    inScope &&
    STATUS_TRANSFERIVEIS.includes(ticket.status) &&
    (user?.role !== 'TECNICO' || ticket.tecnicoId === user?.id || STATUS_NA_FILA.includes(ticket.status));
  const canChangeStatus = isStaff && inScope && ticket.tecnicoId === user?.id && ticket.status !== 'FECHADO';
  // Quem abriu fecha avaliando, qualquer que seja o papel; para ele, não há "fechar sem avaliação".
  const canClose = isAuthor && ticket.status === 'RESOLVIDO';
  const canAdminClose = !isAuthor && (isAdmin || (isGestorOuDiretor && inScope)) && ticket.status === 'RESOLVIDO';
  const canReopen = ticket.status === 'FECHADO' && (isAuthor || (isStaff && inScope) || isAdmin);

  // Correção do local: quem abriu sempre corrige; o Técnico só o chamado que atende;
  // Gestor, Diretor e Admin dentro do escopo. O servidor confere de novo.
  const canEditLocal =
    ticket.status !== 'FECHADO' &&
    (isAuthor ||
      isAdmin ||
      (user?.role === 'TECNICO' && inScope && ticket.tecnicoId === user?.id) ||
      (isGestorOuDiretor && inScope));

  // Classificação da urgência (MEL-01): o técnico responsável e, no escopo, Gestor,
  // Diretor e Admin. Ser autor não dá esse direito.
  const canClassify =
    ticket.status !== 'FECHADO' &&
    inScope &&
    (user?.role === 'TECNICO' ? ticket.tecnicoId === user?.id : isGestorOuDiretor || isAdmin);

  // Anexos (MEL-02/05): quem abriu acrescenta à abertura até o fechamento; a comprovação é da
  // equipe que atende (Técnico só o atribuído), com o chamado em andamento, pendente ou resolvido.
  const anexosAbertura = (ticket.anexos ?? []).filter((a) => a.origem === 'ABERTURA');
  const anexosConclusao = (ticket.anexos ?? []).filter((a) => a.origem === 'CONCLUSAO');
  const canAddAnexos = isAuthor && ticket.status !== 'FECHADO';
  const canComprovar =
    inScope &&
    (user?.role === 'TECNICO' ? ticket.tecnicoId === user?.id : isGestorOuDiretor || isAdmin) &&
    ['EM_ANDAMENTO', 'AGUARDANDO', 'RESOLVIDO'].includes(ticket.status);

  // A abertura guarda só ids. Depois de uma transferência, os nomes atuais do chamado são os do
  // destino: os originais estão no `de` da primeira.
  const origemChamado = history?.find((h) => h.type === 'REATRIBUICAO' && h.content?.transferencia)?.content?.de;

  const renderHistoryContent = (item: any) => {
    const content = item.content as any;
    switch (item.type) {
      case 'ABERTURA':
        return (
          <div>
            Abertura do chamado registrada com urgência <strong>{urgenciaLabel(content.urgencia)}</strong> e tipo <strong>{origemChamado?.problemTypeNome ?? ticket.problemType?.nome}</strong> no tipo de ocorrência <strong>{origemChamado?.sectorNome ?? ticket.sector?.nome}</strong>.
            <div style={{ marginTop: '8px', padding: '12px', background: 'var(--bg-surface-subtle)', borderRadius: '6px', fontSize: '13px', borderLeft: '3px solid var(--primary)' }}>
              {content.descricao}
            </div>
            {Array.isArray(content.anexos) && content.anexos.length > 0 && (
              <div style={{ marginTop: '6px', fontSize: '13px', color: 'var(--text-muted)' }}>
                📎 {content.anexos.join(', ')}
              </div>
            )}
          </div>
        );
      case 'ATRIBUICAO':
        return (
          <div>
            Chamado atribuído ao técnico <strong>{content.tecnicoNome}</strong>.
          </div>
        );
      case 'REATRIBUICAO':
        if (content.transferencia) {
          const mudouUnidade = content.de.unidadeId !== content.para.unidadeId;
          const rotulo = (l: any) => (mudouUnidade ? `${l.sectorNome} (${l.unidadeNome})` : l.sectorNome);
          return (
            <div>
              Chamado transferido por <strong>{content.transferidoPor}</strong>
              {content.tecnicoAnterior && content.tecnicoAnterior !== content.transferidoPor && (
                <>, antes com <strong>{content.tecnicoAnterior}</strong></>
              )}.
              <div style={{ marginTop: '8px', padding: '8px 12px', background: 'var(--hue-blue-bg)', borderRadius: '6px', fontSize: '13px', borderLeft: '3px solid var(--primary)', wordBreak: 'break-word' }}>
                De <strong>{rotulo(content.de)}</strong> para <strong>{rotulo(content.para)}</strong>
                <div style={{ marginTop: '4px' }}>Tipo de Problema: <strong>{content.para.problemTypeNome}</strong></div>
                {content.observacao && (
                  <div style={{ marginTop: '4px', whiteSpace: 'pre-wrap' }}>Observação: {content.observacao}</div>
                )}
              </div>
            </div>
          );
        }
        return (
          <div>
            Chamado reatribuído para o técnico <strong>{content.tecnicoNome}</strong> por <strong>{content.atribuidoPor}</strong>.
          </div>
        );
      case 'MUDANCA_STATUS':
        return (
          <div>
            Status alterado de <span className={`status-badge ${statusBadgeClass(content.from)}`} style={{ padding: '2px 8px', fontSize: '10px' }}>{statusLabel(content.from)}</span> para <span className={`status-badge ${statusBadgeClass(content.to)}`} style={{ padding: '2px 8px', fontSize: '10px' }}>{statusLabel(content.to)}</span>.
            {content.mensagem && (
              <div style={{ marginTop: '8px', padding: '8px 12px', background: 'var(--hue-purple-bg)', borderRadius: '6px', fontSize: '13px', borderLeft: '3px solid var(--hue-purple-text)', color: 'var(--hue-purple-text)' }}>
                <strong>Razão da Pendência:</strong> {content.mensagem}
              </div>
            )}
            {content.resolvidoEm && Math.abs(new Date(content.resolvidoEm).getTime() - new Date(item.criadoEm).getTime()) >= 60_000 && (
              <div style={{ marginTop: '8px', fontSize: '13px', color: 'var(--text-muted)' }}>
                🕒 Atendimento concluído às <strong>{horaCurta(new Date(content.resolvidoEm), new Date(item.criadoEm))}</strong> (registrado às {horaCurta(new Date(item.criadoEm), new Date(content.resolvidoEm))})
              </div>
            )}
            {content.solucao && (
              <div style={{ marginTop: '8px', padding: '12px', background: 'var(--hue-green-bg)', borderRadius: '6px', fontSize: '13px', borderLeft: '3px solid var(--success)', color: 'var(--hue-green-text)' }}>
                <strong>Solução Aplicada:</strong> {content.solucao}
              </div>
            )}
          </div>
        );
      case 'FECHAMENTO':
        return (
          <div>
            Chamado finalizado.
            {content.adminClose ? (
              <div style={{ marginTop: '8px', padding: '8px 12px', background: 'var(--hue-gray-bg)', borderRadius: '6px', fontSize: '13px', color: 'var(--text-muted)' }}>
                <strong>Fechamento Administrativo por {content.fechadoPor}:</strong> {content.motivo}
              </div>
            ) : (
              <div style={{ marginTop: '8px', padding: '8px 12px', background: 'var(--hue-amber-bg)', borderRadius: '6px', fontSize: '13px', borderLeft: '3px solid var(--warning)' }}>
                <strong>Avaliação do Solicitante ({content.avaliadoPor}):</strong>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', margin: '4px 0', color: 'var(--warning)' }}>
                  {Array.from({ length: content.nota || 0 }).map((_, i) => <span key={i}>★</span>)}
                </div>
              </div>
            )}
          </div>
        );
      case 'REABERTURA':
        return (
          <div>
            Chamado reaberto por <strong>{content.reabertoPor}</strong>.
            <div style={{ marginTop: '8px', padding: '8px 12px', background: 'var(--hue-red-bg)', borderRadius: '6px', fontSize: '13px', borderLeft: '3px solid var(--danger)', color: 'var(--hue-red-text)' }}>
              <strong>Motivo da Reabertura:</strong> {content.motivo}
            </div>
          </div>
        );
      case 'EDICAO':
        return (
          <div>
            {content.campo === 'urgencia' ? (
              <>
                Urgência classificada por <strong>{content.editadoPor}</strong>.
                <div style={{ marginTop: '8px', padding: '8px 12px', background: 'var(--hue-amber-bg)', borderRadius: '6px', fontSize: '13px', borderLeft: '3px solid var(--warning)' }}>
                  De <strong>{urgenciaLabel(content.de)}</strong> para <strong>{urgenciaLabel(content.para)}</strong>
                </div>
              </>
            ) : content.campo === 'anexos' ? (
              <>
                {content.para
                  ? content.origem === 'CONCLUSAO' ? 'Comprovação anexada' : 'Anexos adicionados'
                  : content.origem === 'CONCLUSAO' ? 'Comprovação removida' : 'Anexo removido'}{' '}
                por <strong>{content.editadoPor}</strong>.
                <div style={{ marginTop: '8px', padding: '8px 12px', background: 'var(--hue-green-bg)', borderRadius: '6px', fontSize: '13px', borderLeft: '3px solid var(--success)' }}>
                  {content.para ?? content.de}
                </div>
              </>
            ) : content.campo === 'local' ? (
              <>
                Local do chamado corrigido por <strong>{content.editadoPor}</strong>.
                <div style={{ marginTop: '8px', padding: '8px 12px', background: 'var(--hue-blue-bg)', borderRadius: '6px', fontSize: '13px', borderLeft: '3px solid var(--primary)' }}>
                  De <strong>{content.de || 'não informado'}</strong> para <strong>{content.para}</strong>
                </div>
              </>
            ) : (
              <>
                Campo <strong>{content.campo}</strong> alterado por <strong>{content.editadoPor}</strong> de{' '}
                <strong>{content.de || 'não informado'}</strong> para <strong>{content.para}</strong>.
              </>
            )}
          </div>
        );
      case 'MENSAGEM':
        // O lado do balão é o de quem abriu o chamado, não o do papel: um Técnico que abriu
        // um chamado fala como solicitante nele (MEL-06).
        const isAuthorSolicitante = item.author.id === ticket.solicitanteId;
        return (
          <div style={{
            padding: '12px 16px',
            borderRadius: '12px',
            borderTopLeftRadius: isAuthorSolicitante ? '0px' : '12px',
            borderTopRightRadius: isAuthorSolicitante ? '12px' : '0px',
            background: isAuthorSolicitante ? 'var(--hue-purple-bg)' : 'var(--hue-blue-bg)',
            border: isAuthorSolicitante ? '1px solid var(--hue-purple-border)' : '1px solid var(--hue-blue-border)',
            marginTop: '4px',
            color: 'var(--text-main)',
            wordBreak: 'break-word',
            whiteSpace: 'pre-wrap'
          }}>
            {content.mensagem}
          </div>
        );
      default:
        return <div>Evento de histórico registrado.</div>;
    }
  };

  const getMarkerIcon = (type: string, content?: any) => {
    if (type === 'EDICAO' && content?.campo === 'urgencia') return '⚡';
    if (type === 'EDICAO' && content?.campo === 'anexos') return '📎';
    if (type === 'REATRIBUICAO' && content?.transferencia) return '🔀';
    switch (type) {
      case 'ABERTURA': return '📥';
      case 'ATRIBUICAO':
      case 'REATRIBUICAO': return '👤';
      case 'MUDANCA_STATUS': return '⚙';
      case 'FECHAMENTO': return '✓';
      case 'REABERTURA': return '♻';
      case 'MENSAGEM': return '💬';
      case 'EDICAO': return '📍';
      default: return '•';
    }
  };

  return (
    <main className="main-content" style={{ maxWidth: '1200px', margin: '40px auto', width: '100%', padding: '0 20px' }}>
      {/* Voltar */}
      <div style={{ marginBottom: '24px' }}>
        <Link to="/chamados" className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: '14px' }}>
          ← Voltar para Lista
        </Link>
      </div>

      {aviso && (
        <div className="alert alert-success" role="status" style={{ marginBottom: '24px' }}>
          {aviso}
        </div>
      )}

      {actionError && (
        <div className="alert alert-danger" style={{ marginBottom: '24px' }}>
          {actionError}
        </div>
      )}

      {/* Grid Principal */}
      <div className="grid-2-1">
        
        {/* Esquerda: Informações e Timeline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
          
          {/* Card Detalhes */}
          <div className="glass-panel" style={{ padding: '32px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <span style={{ fontSize: '14px', color: 'var(--primary-main)', fontWeight: 'bold', fontFamily: 'monospace' }}>
                  CHAMADO #{ticket.numero}
                </span>
                <h1 style={{ fontSize: '28px', marginTop: '4px', marginBottom: '12px' }}>{ticket.titulo}</h1>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <span className={`status-badge ${STATUS_BADGE_CLASSES[ticket.status]}`}>
                    {STATUS_LABELS[ticket.status]}
                  </span>
                  <span className={`urgencia-badge ${urgenciaBadgeClass(ticket.urgencia)}`}>
                    Urgência: {urgenciaLabel(ticket.urgencia)}
                  </span>
                  {canClassify && (
                    <select
                      className="input-field"
                      aria-label="Classificar urgência"
                      style={{ width: 'auto', padding: '4px 8px', fontSize: '13px' }}
                      value=""
                      disabled={urgenciaMutation.isPending}
                      onChange={(e) => {
                        if (e.target.value) urgenciaMutation.mutate(e.target.value as NivelUrgenciaType);
                      }}
                    >
                      <option value="">{ticket.urgencia ? 'Alterar urgência…' : 'Classificar urgência…'}</option>
                      {NivelUrgenciaEnum.options
                        .filter((u) => u !== ticket.urgencia)
                        .map((u) => (
                          <option key={u} value={u}>{URGENCIA_LABELS[u]}</option>
                        ))}
                    </select>
                  )}
                  <span style={{ fontSize: '13px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center' }}>
                    Tipo de Ocorrência: {ticket.sector?.nome} | Tipo: {ticket.problemType?.nome}
                  </span>
                </div>

                {/* Razão da Pendência corrente. Condicionada à existência do valor: os
                    chamados colocados em pendência antes desta coluna têm `pendenciaMotivo`
                    nulo, e um rótulo vazio seria pior que nenhum. */}
                {ticket.status === 'AGUARDANDO' && ticket.pendenciaMotivo && (
                  <div style={{
                    marginTop: '12px',
                    padding: '8px 12px',
                    background: 'var(--hue-purple-bg)',
                    borderRadius: '6px',
                    fontSize: '13px',
                    borderLeft: '3px solid var(--hue-purple-text)',
                    color: 'var(--hue-purple-text)',
                  }}>
                    <strong>Razão da Pendência:</strong> {ticket.pendenciaMotivo}
                  </div>
                )}
              </div>
            </div>

            {/* Metadados */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '24px',
              padding: '24px 0',
              borderTop: '1px solid var(--border)',
              borderBottom: '1px solid var(--border)',
              fontSize: '14px'
            }}>
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Solicitante</span>
                <strong style={{ color: 'var(--text-main)' }}>{ticket.solicitante.nome}</strong>
                {ticket.solicitante.cargo && (
                  <span style={{ display: 'block', fontSize: '13px', color: 'var(--text-main)', marginTop: '2px' }}>{ticket.solicitante.cargo}</span>
                )}
                <span style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>{ticket.solicitante.email}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Técnico Responsável</span>
                {ticket.tecnico ? (
                  <>
                    <strong style={{ color: 'var(--text-main)' }}>{ticket.tecnico.nome}</strong>
                    <span style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>{ticket.tecnico.email}</span>
                  </>
                ) : (
                  <em style={{ color: 'var(--text-muted)' }}>Não atribuído</em>
                )}
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Unidade</span>
                <strong style={{ color: 'var(--text-main)' }}>{ticket.unidade.nome}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Local</span>
                {editingLocal ? (
                  <div>
                    <SeletorLocal
                      unidadeId={ticket.localUnidadeId ?? ticket.unidadeId}
                      valor={localDraft}
                      onChange={(v) => {
                        setLocalDraft(v);
                        setLocalError(null);
                      }}
                      erro={localError}
                      onEscape={cancelEditingLocal}
                      autoFocus
                    />
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                      <button
                        className="btn btn-primary"
                        style={{ padding: '4px 12px', fontSize: '12px' }}
                        onClick={handleSubmitLocal}
                        disabled={localMutation.isPending}
                      >
                        {localMutation.isPending ? 'Salvando...' : 'Salvar'}
                      </button>
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '4px 12px', fontSize: '12px' }}
                        onClick={cancelEditingLocal}
                        disabled={localMutation.isPending}
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    {ticket.local ? (
                      <strong style={{ color: 'var(--text-main)' }}>{ticket.local}</strong>
                    ) : (
                      <em style={{ color: 'var(--text-muted)' }}>Não informado</em>
                    )}
                    {ticket.local && !ticket.localId && (
                      <span
                        className="badge-secondary"
                        title="Local informado como &quot;Outro&quot;, fora do cadastro de Locais"
                        style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '999px', border: '1px dashed var(--text-muted)', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}
                      >
                        não cadastrado
                      </span>
                    )}
                    {canEditLocal && (
                      <button
                        type="button"
                        onClick={startEditingLocal}
                        title="Corrigir o local do chamado"
                        aria-label="Corrigir o local do chamado"
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          padding: '0 2px',
                          fontSize: '13px',
                          color: 'var(--primary)',
                        }}
                      >
                        ✎
                      </button>
                    )}
                  </span>
                )}
                {ticket.local && ticket.localUnidade && (
                  <span style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Fica em: <strong>{ticket.localUnidade.nome}</strong>
                  </span>
                )}
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Tipo de Ocorrência</span>
                <strong style={{ color: 'var(--text-main)' }}>{ticket.sector?.nome || '-'}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Datas</span>
                <span style={{ display: 'block', fontSize: '13px' }}>Abertura: <strong>{formatData(ticket.criadoEm)}</strong></span>
                {ticket.resolvidoEm && (
                  <span style={{ display: 'block', fontSize: '13px', marginTop: '4px' }}>Resolvido em: <strong>{formatData(ticket.resolvidoEm)}</strong></span>
                )}
                <span style={{ display: 'block', fontSize: '13px', marginTop: '4px' }}>Atualizado: <strong>{formatData(ticket.atualizadoEm)}</strong></span>
              </div>
            </div>

            {/* Descrição Principal */}
            <div style={{ marginTop: '24px' }}>
              <span style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 500 }}>Descrição</span>
              <p style={{
                color: 'var(--text-main)',
                fontSize: '15px',
                lineHeight: '1.6',
                whiteSpace: 'pre-wrap',
                padding: '16px',
                background: 'var(--bg-surface-subtle)',
                border: '1px solid var(--border)',
                borderRadius: '8px'
              }}>
                {ticket.descricao}
              </p>
            </div>

            {/* Anexos da abertura e comprovação da conclusão (MEL-02, MEL-05) */}
            {(anexosAbertura.length > 0 || canAddAnexos) && (
              <SecaoAnexos
                ticketId={ticket.id}
                origem="ABERTURA"
                titulo="Anexos"
                anexos={anexosAbertura}
                usuarioId={user?.id}
                editavel={ticket.status !== 'FECHADO'}
                podeAdicionar={canAddAnexos}
                textoAdicionar="+ Adicionar anexos"
                onAlterado={invalidateQueries}
              />
            )}
            {(anexosConclusao.length > 0 || canComprovar) && (
              <SecaoAnexos
                ticketId={ticket.id}
                origem="CONCLUSAO"
                titulo="Comprovação"
                anexos={anexosConclusao}
                usuarioId={user?.id}
                editavel={ticket.status !== 'FECHADO'}
                podeAdicionar={canComprovar}
                textoAdicionar="+ Anexar comprovação"
                onAlterado={invalidateQueries}
              />
            )}
          </div>

          {/* Timeline (Tarefa 13.2) */}
          <div className="glass-panel" style={{ padding: '32px' }}>
            <h3 style={{ fontSize: '20px', marginBottom: '16px' }}>Linha do Tempo do Chamado</h3>
            
            {loadingHistory ? (
              <p style={{ color: 'var(--text-muted)' }}>Carregando histórico...</p>
            ) : !history || history.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>Nenhum evento registrado.</p>
            ) : (
              <div className="timeline">
                {history.map((item) => (
                  <div key={item.id} className="timeline-item">
                    <span className="timeline-marker">
                      {getMarkerIcon(item.type, item.content)}
                    </span>
                    <div className="timeline-content">
                      <div className="timeline-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '8px' }}>
                        <span>
                          <strong>{item.author.nome}</strong> ({item.author.role.replace('_', ' ')})
                        </span>
                        <span className="timeline-time">{formatData(item.criadoEm)}</span>
                      </div>
                      <div style={{ fontSize: '14px', color: 'var(--text-main)', marginTop: '8px', lineHeight: '1.5' }}>
                        {renderHistoryContent(item)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Envio de Mensagens */}
          <div className="glass-panel" style={{ padding: '32px', marginTop: '24px' }}>
            <h3 style={{ fontSize: '18px', marginBottom: '16px' }}>Nova Mensagem</h3>
            
            {ticket.status === 'FECHADO' ? (
              <div className="alert alert-secondary" style={{ margin: 0, fontSize: '14px' }}>
                Este chamado está fechado. Para continuar, utilize a opção "Reabrir Chamado".
              </div>
            ) : (
              <form onSubmit={(e) => {
                e.preventDefault();
                if (messageText.trim().length > 0 && messageText.length <= 2000) {
                  sendMessageMutation.mutate(messageText);
                }
              }}>
                <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <textarea
                    rows={4}
                    placeholder="Digite sua mensagem para o técnico/solicitante..."
                    className="form-control"
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    style={{
                      width: '100%',
                      background: 'var(--bg-surface-subtle)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      padding: '12px',
                      color: 'var(--text-main)',
                      resize: 'vertical',
                      fontSize: '14px'
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}>
                    <span style={{ fontSize: '12px', color: messageText.length > 2000 ? 'var(--danger)' : 'var(--text-muted)' }}>
                      {messageText.length}/2000 caracteres
                    </span>
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={messageText.trim().length === 0 || messageText.length > 2000 || sendMessageMutation.isPending}
                      style={{ padding: '8px 24px', fontSize: '14px' }}
                    >
                      {sendMessageMutation.isPending ? 'Enviando...' : 'Enviar Mensagem'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>

        </div>

        {/* Direita: Ações Disponíveis */}
        <div className="glass-panel ticket-actions-panel" style={{ padding: '24px', position: 'sticky', top: '94px' }}>
          <h3 style={{ fontSize: '18px', marginBottom: '16px', borderBottom: '1px solid var(--border)', paddingBottom: '12px' }}>
            Ações do Chamado
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* Se nenhuma ação for possível */}
            {!canAssign && !canReassign && !canTransfer && !canChangeStatus && !canClose && !canAdminClose && !canReopen && (
              <p style={{ color: 'var(--text-muted)', fontSize: '14px', textAlign: 'center', padding: '20px 0' }}>
                Nenhuma ação disponível no momento para o seu cargo e o status atual do chamado.
              </p>
            )}

            {/* 1. Assumir Chamado (Técnico) */}
            {canAssign && (
              <button
                className="btn btn-primary"
                onClick={() => assignMutation.mutate()}
                disabled={assignMutation.isPending}
                style={{ width: '100%' }}
              >
                {assignMutation.isPending ? 'Assumindo chamado...' : '🙋 Assumir Chamado'}
              </button>
            )}

            {/* 2. Alterar Status (Técnico Atribuído) */}
            {canChangeStatus && (
              <>
                {ticket.status === 'AGUARDANDO' && (
                  <button
                    className="btn btn-primary"
                    onClick={() => statusMutation.mutate({ status: 'EM_ANDAMENTO' })}
                    disabled={statusMutation.isPending}
                    style={{ width: '100%' }}
                  >
                    ▶ Retomar Atendimento (Em Andamento)
                  </button>
                )}

                {ticket.status === 'EM_ANDAMENTO' && (
                  <>
                    <button
                      className="btn btn-secondary"
                      onClick={() => setShowStatusModal('AGUARDANDO')}
                      style={{ width: '100%', borderColor: 'var(--warning-glow)' }}
                    >
                      ⏸ Colocar em Pendente
                    </button>
                    <button
                      className="btn btn-primary"
                      onClick={abrirResolucao}
                      style={{ width: '100%', backgroundColor: 'var(--success)', boxShadow: '0 4px 14px var(--success-glow)' }}
                    >
                      ✓ Marcar como Resolvido
                    </button>
                  </>
                )}
              </>
            )}

            {/* 3. Reatribuir (Gestor / Diretor / Admin) */}
            {canReassign && (
              <button
                className="btn btn-secondary"
                onClick={() => setShowReassignModal(true)}
                style={{ width: '100%' }}
              >
                🔄 Reatribuir Chamado
              </button>
            )}

            {/* 3b. Transferir para outra área ou Unidade (MEL-04) */}
            {canTransfer && (
              <button
                className="btn btn-secondary"
                onClick={() => {
                  setAviso(null);
                  setShowTransferModal(true);
                }}
                style={{ width: '100%' }}
              >
                🔀 Transferir Chamado
              </button>
            )}

            {/* 4. Fechar Chamado (Solicitante) */}
            {canClose && (
              <button
                className="btn btn-primary"
                onClick={() => setShowCloseModal(true)}
                style={{ width: '100%', backgroundColor: 'var(--success)', boxShadow: '0 4px 14px var(--success-glow)' }}
              >
                ✓ Finalizar e Avaliar
              </button>
            )}

            {/* 5. Fechamento Administrativo (Gestor / Diretor / Admin) */}
            {canAdminClose && (
              <button
                className="btn btn-secondary"
                onClick={() => setShowAdminCloseModal(true)}
                style={{ width: '100%' }}
              >
                🔒 Fechamento Administrativo
              </button>
            )}

            {/* 6. Reabrir Chamado (Todos com acesso, se fechado) */}
            {canReopen && (
              <button
                className="btn btn-danger"
                onClick={() => setShowReopenModal(true)}
                style={{ width: '100%' }}
              >
                ♻ Reabrir Chamado
              </button>
            )}
          </div>
        </div>

      </div>

      {/* ================= MODAIS ================= */}

      {/* Modal Reatribuir */}
      {showReassignModal && (
        <div className="modal-overlay">
          <div className="glass-panel modal-content">
            <h3 style={{ fontSize: '20px', marginBottom: '16px' }}>Reatribuir Chamado</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '20px' }}>
              Selecione um técnico da unidade para assumir o chamado.
            </p>
            <form onSubmit={(e) => {
              e.preventDefault();
              if (selectedTecnicoId) reassignMutation.mutate(Number(selectedTecnicoId));
            }}>
              <div className="form-group">
                <label className="form-label">Técnico Destino</label>
                <select
                  className="input-field"
                  value={selectedTecnicoId}
                  onChange={(e) => setSelectedTecnicoId(e.target.value !== '' ? Number(e.target.value) : '')}
                  required
                >
                  <option value="">Selecione um técnico...</option>
                  {tecnicosDisponiveis.map((tec) => (
                    <option key={tec.id} value={tec.id}>
                      {tec.nome}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', gap: '12px', marginTop: '24px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => {
                  setShowReassignModal(false);
                  setSelectedTecnicoId('');
                }}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={!selectedTecnicoId || reassignMutation.isPending}>
                  {reassignMutation.isPending ? 'Reatribuindo...' : 'Confirmar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showTransferModal && (
        <ModalTransferencia
          ticket={ticket}
          mantemAcesso={isAdmin || isAuthor}
          onFechar={() => setShowTransferModal(false)}
          onTransferido={(resultado) => {
            setShowTransferModal(false);
            queryClient.invalidateQueries({ queryKey: ['tickets'] });
            if (resultado.visivel) {
              setAviso(resultado.message);
              invalidateQueries();
              return;
            }
            // O chamado saiu do escopo: recarregá-lo daria 404 (design D9).
            navigate('/chamados', { replace: true, state: { aviso: resultado.message } });
            queryClient.removeQueries({ queryKey: ['ticket', id] });
            queryClient.removeQueries({ queryKey: ['ticketHistory', id] });
          }}
        />
      )}

      {/* Modal Status (Pendente / Resolvido) */}
      {showStatusModal && (
        <div className="modal-overlay">
          <div className="glass-panel modal-content">
            <h3 style={{ fontSize: '20px', marginBottom: '16px' }}>
              {showStatusModal === 'AGUARDANDO' ? 'Colocar em Pendente' : 'Resolver Chamado'}
            </h3>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              if (showStatusModal === 'AGUARDANDO') {
                statusMutation.mutate({ status: 'AGUARDANDO', mensagem: statusMessage });
              } else {
                setErroResolucao(null);
                resolverMutation.mutate();
              }
            }}>
              {showStatusModal === 'AGUARDANDO' ? (
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <label className="form-label" htmlFor="pendencia-motivo-input">Razão da Pendência</label>
                    <span style={{ fontSize: '11px', color: statusMessage.trim().length >= 2 ? 'var(--success-main)' : 'var(--text-muted)' }}>
                      {statusMessage.length}/{MAX_PENDENCIA_MOTIVO_LENGTH} caractere(s) (mínimo 2)
                    </span>
                  </div>
                  <input
                    id="pendencia-motivo-input"
                    type="text"
                    list="razoes-pendencia-sugeridas"
                    className="input-field"
                    placeholder="Ex.: Aguardando peça de reposição pelo fornecedor"
                    value={statusMessage}
                    onChange={(e) => setStatusMessage(e.target.value)}
                    maxLength={MAX_PENDENCIA_MOTIVO_LENGTH}
                    autoComplete="off"
                    required
                  />
                  <datalist id="razoes-pendencia-sugeridas">
                    {razoesPendencia?.map((r) => (
                      <option key={r} value={r} />
                    ))}
                  </datalist>
                </div>
              ) : (
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <label className="form-label">Solução Aplicada</label>
                    <span style={{ fontSize: '11px', color: statusSolution.trim().length >= 10 ? 'var(--success-main)' : 'var(--text-muted)' }}>
                      {statusSolution.trim().length}/10 chars min
                    </span>
                  </div>
                  <textarea
                    className="input-field"
                    style={{ minHeight: '120px', resize: 'vertical' }}
                    placeholder="Descreva o que foi feito para solucionar o problema."
                    value={statusSolution}
                    onChange={(e) => setStatusSolution(e.target.value)}
                    required
                  ></textarea>
                  <label className="form-label" htmlFor="hora-resolucao" style={{ marginTop: '16px' }}>
                    Data/Hora de Resolução <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(quando o serviço terminou)</span>
                  </label>
                  <input
                    id="hora-resolucao"
                    type="datetime-local"
                    className="input-field"
                    value={horaResolucao}
                    onChange={(e) => {
                      setHoraResolucao(e.target.value);
                      setHoraResolucaoEditada(true);
                    }}
                    disabled={resolverMutation.isPending}
                    required
                  />
                  {/* Sem min/max no input: a validação nativa do navegador barraria o envio com
                      uma mensagem genérica; a nossa informa o limite (validarHoraResolucao). */}
                  <small style={{ display: 'block', marginTop: '4px', color: 'var(--text-muted)', fontSize: '12px' }}>
                    Entre {formatarDataHora(inicioAtendimento)} (início do atendimento) e agora.
                  </small>
                  <label className="form-label" htmlFor="comprovacao-input" style={{ marginTop: '16px' }}>
                    Comprovação <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(opcional — foto do reparo, laudo, ordem de serviço)</span>
                  </label>
                  <SeletorAnexos arquivos={comprovacao} onChange={setComprovacao} disabled={resolverMutation.isPending} inputId="comprovacao-input" />
                  {erroResolucao && (
                    <p role="alert" style={{ color: 'var(--danger-main)', fontSize: '13px', marginTop: '8px' }}>⚠ {erroResolucao}</p>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', gap: '12px', marginTop: '24px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => {
                  setShowStatusModal(null);
                  setStatusMessage('');
                  setStatusSolution('');
                  setComprovacao([]);
                  setErroResolucao(null);
                }}>
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={
                    statusMutation.isPending ||
                    resolverMutation.isPending ||
                    (showStatusModal === 'AGUARDANDO' && statusMessage.trim().length < 2) ||
                    (showStatusModal === 'RESOLVIDO' && (statusSolution.trim().length < 10 || !horaResolucao))
                  }
                >
                  {statusMutation.isPending || resolverMutation.isPending ? 'Processando...' : 'Confirmar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Fechar com Avaliação (Satisfação) (Tarefa 14) */}
      {showCloseModal && (
        <div className="modal-overlay">
          <div className="glass-panel modal-content" style={{ textAlign: 'center' }}>
            <h3 style={{ fontSize: '22px', marginBottom: '12px' }}>Finalizar Chamado</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '24px' }}>
              Por favor, avalie a qualidade do atendimento prestado pelo técnico para finalizar o chamado.
            </p>

            <form onSubmit={(e) => {
              e.preventDefault();
              if (satisfactionRating > 0) closeMutation.mutate(satisfactionRating);
            }}>
              {/* Star Rating interativo (Tarefa 14.1 e 14.2) */}
              <StarRating rating={satisfactionRating} onChange={setSatisfactionRating} />
              
              <div style={{ margin: '16px 0', fontSize: '14px', fontWeight: 500 }}>
                {satisfactionRating === 0 ? (
                  <span style={{ color: 'var(--danger-main)' }}>Selecione uma avaliação</span>
                ) : (
                  <span style={{ color: 'var(--success-main)' }}>Avaliação selecionada: {satisfactionRating} de 5</span>
                )}
              </div>

              {/* Botões (com bloqueio na confirmação - Tarefa 14.3) */}
              <div style={{ display: 'flex', gap: '12px', marginTop: '32px', justifyContent: 'center' }}>
                <button type="button" className="btn btn-secondary" onClick={() => {
                  setShowCloseModal(false);
                  setSatisfactionRating(0);
                }}>
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ backgroundColor: 'var(--success)', border: 'none' }}
                  disabled={satisfactionRating === 0 || closeMutation.isPending}
                >
                  {closeMutation.isPending ? 'Finalizando...' : 'Confirmar Fechamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Fechamento Administrativo */}
      {showAdminCloseModal && (
        <div className="modal-overlay">
          <div className="glass-panel modal-content">
            <h3 style={{ fontSize: '20px', marginBottom: '16px' }}>Fechamento Administrativo</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '20px' }}>
              Esta ação finalizará o chamado sem solicitar avaliação do solicitante.
            </p>
            <form onSubmit={(e) => {
              e.preventDefault();
              adminCloseMutation.mutate(closeReason);
            }}>
              <div className="form-group">
                <label className="form-label">Motivo do Fechamento Administrativo</label>
                <textarea
                  className="input-field"
                  style={{ minHeight: '100px', resize: 'vertical' }}
                  placeholder="Ex: Fechado devido à inatividade do solicitante por mais de 5 dias."
                  value={closeReason}
                  onChange={(e) => setCloseReason(e.target.value)}
                  required
                ></textarea>
              </div>
              <div style={{ display: 'flex', gap: '12px', marginTop: '24px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => {
                  setShowAdminCloseModal(false);
                  setCloseReason('');
                }}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={closeReason.trim() === '' || adminCloseMutation.isPending}>
                  {adminCloseMutation.isPending ? 'Finalizando...' : 'Confirmar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reabrir */}
      {showReopenModal && (
        <div className="modal-overlay">
          <div className="glass-panel modal-content">
            <h3 style={{ fontSize: '20px', marginBottom: '16px' }}>Reabrir Chamado</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '20px' }}>
              O chamado voltará para o status Reaberto e exigirá atendimento técnico.
            </p>
            <form onSubmit={(e) => {
              e.preventDefault();
              if (reopenReason.trim().length >= 10) reopenMutation.mutate(reopenReason);
            }}>
              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <label className="form-label">Motivo da Reabertura</label>
                  <span style={{ fontSize: '11px', color: reopenReason.trim().length >= 10 ? 'var(--success-main)' : 'var(--text-muted)' }}>
                    {reopenReason.trim().length}/10 chars min
                  </span>
                </div>
                <textarea
                  className="input-field"
                  style={{ minHeight: '100px', resize: 'vertical' }}
                  placeholder="Explique detalhadamente o motivo da reabertura do chamado (ex: O computador voltou a apresentar tela azul ao ligar)."
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  required
                ></textarea>
              </div>
              <div style={{ display: 'flex', gap: '12px', marginTop: '24px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => {
                  setShowReopenModal(false);
                  setReopenReason('');
                }}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" style={{ backgroundColor: 'var(--danger)' }} disabled={reopenReason.trim().length < 10 || reopenMutation.isPending}>
                  {reopenMutation.isPending ? 'Reabrindo...' : 'Reabrir'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


    </main>
  );
};
