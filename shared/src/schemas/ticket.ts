import { z } from 'zod';
import { localNomeSchema } from './local.js';

export const TicketStatusEnum = z.enum([
  'ABERTO',
  'EM_ANDAMENTO',
  'AGUARDANDO',
  'RESOLVIDO',
  'FECHADO',
  'REABERTO',
]);

/**
 * Todos os status exceto FECHADO, derivados do enum — usado pelo card "Críticos" do Dashboard,
 * que conta `status <> 'FECHADO'`. Nunca escrever essa lista à mão: um status novo no workflow
 * precisa entrar aqui automaticamente.
 */
export const STATUS_NAO_FECHADOS = TicketStatusEnum.options.filter((s) => s !== 'FECHADO');

/**
 * Rótulos legíveis dos status, em português. Fonte única consumida pelas etiquetas da
 * listagem, dos cartões e dos detalhes, pela linha do tempo, pelo filtro de status e pelo
 * relatório em PDF — nenhuma dessas superfícies deve imprimir o valor cru do enum.
 *
 * `AGUARDANDO` é apresentado como "Pendente": a renomeação é da camada de texto, como em
 * `Sector` → "Tipo de Ocorrência". O identificador do enum não muda.
 *
 * Sendo um `Record<TicketStatusType, string>`, um status novo sem rótulo aqui quebra o
 * build em vez de aparecer em maiúsculas na tela.
 */
export const STATUS_LABELS: Record<z.infer<typeof TicketStatusEnum>, string> = {
  ABERTO: 'Aberto',
  EM_ANDAMENTO: 'Em Andamento',
  AGUARDANDO: 'Pendente',
  RESOLVIDO: 'Resolvido',
  FECHADO: 'Fechado',
  REABERTO: 'Reaberto',
};

/**
 * Classe CSS da etiqueta de cada status. Mesma duplicação que os rótulos tinham: as três
 * funções `getStatusBadgeClass` do frontend liam daqui.
 *
 * `badge-aguardando` é identificador de código (classe CSS) e permanece como está — só o
 * rótulo foi renomeado para "Pendente".
 */
export const STATUS_BADGE_CLASSES: Record<z.infer<typeof TicketStatusEnum>, string> = {
  ABERTO: 'badge-aberto',
  EM_ANDAMENTO: 'badge-andamento',
  AGUARDANDO: 'badge-aguardando',
  RESOLVIDO: 'badge-resolvido',
  FECHADO: 'badge-fechado',
  REABERTO: 'badge-reaberto',
};

/**
 * Rótulo de um status que chega como texto solto — o caso da linha do tempo, cujo
 * `TicketHistory.content` é JSON e portanto não é tipado pelo enum. Um valor fora do
 * enum devolve a si mesmo, para que a tela nunca fique em branco.
 */
export function statusLabel(status: string): string {
  return STATUS_LABELS[status as z.infer<typeof TicketStatusEnum>] ?? status;
}

/** Contraparte de `statusLabel` para a classe da etiqueta. */
export function statusBadgeClass(status: string): string {
  return STATUS_BADGE_CLASSES[status as z.infer<typeof TicketStatusEnum>] ?? 'badge-secondary';
}

export const NivelUrgenciaEnum = z.enum([
  'BAIXA',
  'MEDIA',
  'ALTA',
  'CRITICA',
]);

/**
 * Urgência ainda não definida pela equipe. No banco é `null`; só existe como valor
 * nomeado no filtro da listagem e nos rótulos.
 */
export const URGENCIA_A_CLASSIFICAR = 'A_CLASSIFICAR' as const;
export const URGENCIA_A_CLASSIFICAR_LABEL = 'A classificar';

/** Fonte única dos rótulos de urgência (listagem, detalhes, histórico e PDF). */
export const URGENCIA_LABELS: Record<z.infer<typeof NivelUrgenciaEnum>, string> = {
  BAIXA: 'Baixa',
  MEDIA: 'Média',
  ALTA: 'Alta',
  CRITICA: 'Crítica',
};

export function urgenciaLabel(urgencia: string | null | undefined): string {
  if (!urgencia) return URGENCIA_A_CLASSIFICAR_LABEL;
  return URGENCIA_LABELS[urgencia as z.infer<typeof NivelUrgenciaEnum>] ?? urgencia;
}

/** Classe do selo de urgência; "A classificar" tem selo próprio, distinto dos níveis. */
export function urgenciaBadgeClass(urgencia: string | null | undefined): string {
  switch (urgencia) {
    case 'BAIXA': return 'badge-urgencia-baixa';
    case 'MEDIA': return 'badge-urgencia-media';
    case 'ALTA': return 'badge-urgencia-alta';
    case 'CRITICA': return 'badge-urgencia-critica';
    default: return 'badge-urgencia-a-classificar';
  }
}

/**
 * Tipos de evento da linha do tempo do chamado. Precisa ficar em paridade com o enum
 * `HistoryType` do Prisma e com o `switch` de apresentação do frontend — um valor novo
 * que entre só de um lado aparece sem rótulo na linha do tempo.
 *
 * `EDICAO` é genérico de propósito (campo + valor anterior + valor novo): a edição de
 * outro campo, no futuro, não precisa de mais um valor de enum.
 */
export const HistoryTypeEnum = z.enum([
  'ABERTURA',
  'MENSAGEM',
  'MUDANCA_STATUS',
  'ATRIBUICAO',
  'REATRIBUICAO',
  'FECHAMENTO',
  'REABERTURA',
  'EDICAO',
]);

/**
 * O título não é informado pelo cliente: o servidor o deriva do Tipo de Problema e do
 * local no momento da criação. O local chega como `localId` (cadastro) ou `local` (texto
 * de "Outro"); a resolução contra o cadastro da Unidade roda no servidor, em
 * `backend/src/lib/local.ts`.
 */
const localInformadoShape = {
  /** Local escolhido do cadastro da Unidade. */
  localId: z.number().int().positive('Local inválido').optional(),
  /** Descrição de um local fora do cadastro ("Outro"). */
  local: localNomeSchema.optional(),
};

/** O local vem do cadastro ou descrito como "Outro": exatamente um dos dois. */
function exigirUmLocal(data: { localId?: number; local?: string }, ctx: z.RefinementCtx) {
  if (data.localId === undefined && data.local === undefined) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Informe o local do problema', path: ['local'] });
  } else if (data.localId !== undefined && data.local !== undefined) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Informe um local do cadastro ou descreva outro, não os dois', path: ['local'] });
  }
}

export const createTicketSchema = z.object({
  ...localInformadoShape,
  descricao: z
    .string()
    .min(10, 'A descrição deve ter no mínimo 10 caracteres')
    .max(2000, 'A descrição deve ter no máximo 2000 caracteres'),
  sectorId: z.number().int().positive('Setor inválido'),
  problemTypeId: z.number().int().positive('Tipo de problema inválido'),
  // Opcional: o Solicitante não informa (o servidor desconsidera); os demais perfis podem.
  urgencia: NivelUrgenciaEnum.optional(),
}).superRefine(exigirUmLocal);

/** Tetos da Razão da Pendência, compartilhados com o campo da interface. */
export const MIN_PENDENCIA_MOTIVO_LENGTH = 2;
export const MAX_PENDENCIA_MOTIVO_LENGTH = 100;

/**
 * Transição de status. Ao entrar em pendência (`AGUARDANDO`), `mensagem` carrega a Razão da
 * Pendência — texto curto escolhido da lista de razões já registradas no Tipo de Ocorrência
 * ou digitado livremente. O campo chega aqui apenas aparado: a normalização completa
 * (colapso de espaços e reaproveitamento da grafia existente no Sector) roda no servidor,
 * em `backend/src/lib/pendencia.ts`.
 */
export const ticketStatusSchema = z
  .object({
    status: TicketStatusEnum,
    mensagem: z.string().optional(),
    solucao: z.string().optional(),
    /** Hora real do fim do serviço (só com `RESOLVIDO`). Ausente = a hora do registro. */
    resolvidoEm: z.string().datetime({ offset: true, message: 'Data/hora de resolução inválida' }).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'AGUARDANDO') {
      const razao = data.mensagem?.trim() ?? '';
      if (razao.length < MIN_PENDENCIA_MOTIVO_LENGTH) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `A Razão da Pendência é obrigatória e deve ter no mínimo ${MIN_PENDENCIA_MOTIVO_LENGTH} caracteres`,
          path: ['mensagem'],
        });
      } else if (razao.length > MAX_PENDENCIA_MOTIVO_LENGTH) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `A Razão da Pendência deve ter no máximo ${MAX_PENDENCIA_MOTIVO_LENGTH} caracteres`,
          path: ['mensagem'],
        });
      }
    }
    if (data.status === 'RESOLVIDO' && (!data.solucao || data.solucao.trim().length < 10)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A solução é obrigatória e deve ter pelo menos 10 caracteres para resolver o chamado',
        path: ['solucao'],
      });
    }
  });

/** Folga para relógio de aparelho adiantado ao validar a hora de resolução. */
export const RESOLUCAO_TOLERANCIA_FUTURO_MS = 2 * 60 * 1000;

/** Fuso único do cliente, usado nas mensagens que citam horários. */
export const FUSO_CLIENTE = 'America/Sao_Paulo';

/** "21/12/2026 10:40" no fuso do cliente. */
export function formatarDataHora(data: Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: FUSO_CLIENTE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(data)
    .replace(',', '');
}

/**
 * Regra única dos limites da hora de resolução (design E3, D2), usada pelo servidor e
 * pelo modal (que valida antes de subir a comprovação). O piso é o início do atendimento
 * atual, comparado em minutos — o campo `datetime-local` não tem segundos. Devolve a
 * mensagem de recusa, ou `null` quando a hora é aceita.
 */
export function validarHoraResolucao(resolvidoEm: Date, inicioAtendimento: Date, agora: Date = new Date()): string | null {
  if (isNaN(resolvidoEm.getTime())) return 'Data/hora de resolução inválida.';
  if (resolvidoEm.getTime() > agora.getTime() + RESOLUCAO_TOLERANCIA_FUTURO_MS) {
    return 'A resolução não pode estar no futuro.';
  }
  const piso = Math.floor(inicioAtendimento.getTime() / 60000) * 60000;
  if (resolvidoEm.getTime() < piso) {
    return `A resolução não pode ser anterior a ${formatarDataHora(inicioAtendimento)}, quando o chamado entrou em atendimento.`;
  }
  return null;
}

export const assignTicketSchema = z.object({
  tecnicoId: z.number().int().positive().optional(),
});

export const satisfactionSchema = z.object({
  nota: z
    .number()
    .int()
    .min(1, 'A nota deve ser entre 1 e 5')
    .max(5, 'A nota deve ser entre 1 e 5'),
});

/**
 * Aceita um ou mais status na query string, como lista separada por vírgula
 * (`?status=ABERTO,REABERTO`) ou parâmetro repetido. Valor único segue válido;
 * vazio equivale a ausente; qualquer item fora do enum reprova a validação (400).
 */
const statusListSchema = z.preprocess((value) => {
  const raw = Array.isArray(value) ? value : value === undefined ? [] : [value];
  const items = raw.flatMap((v) => String(v).split(',')).map((v) => v.trim()).filter(Boolean);
  return items.length > 0 ? items : undefined;
}, z.array(TicketStatusEnum).optional());

export const ticketQuerySchema = z.object({
  search: z.string().optional(),
  status: statusListSchema,
  urgencia: z.union([NivelUrgenciaEnum, z.literal(URGENCIA_A_CLASSIFICAR)]).optional(),
  /** "Meus Chamados": só os chamados abertos pelo próprio usuário, fora da fila de atendimento. */
  meus: z.preprocess((v) => v === 'true' || v === '1' || v === true, z.boolean()).optional(),
  unidadeId: z.coerce.number().int().positive().optional(),
  sectorId: z.coerce.number().int().positive().optional(),
  problemTypeId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().default(20),
});

/**
 * Correção da localidade de um chamado já aberto. As regras do campo são as mesmas
 * da abertura — o local é o mesmo campo, corrigido depois.
 */
export const updateTicketLocalSchema = z.object(localInformadoShape).superRefine(exigirUmLocal);

/** Classificação da urgência pela equipe. Não aceita nulo: voltar a "A classificar" é non-goal. */
export const classificarUrgenciaSchema = z.object({
  urgencia: NivelUrgenciaEnum,
});

/**
 * Status de que um chamado pode ser transferido (MEL-04). `RESOLVIDO` espera a avaliação de
 * quem abriu e `FECHADO` é registro histórico. Fica fora de `ALLOWED_TRANSITIONS` de propósito:
 * a volta a `ABERTO` só existe pela rota de transferência.
 */
export const STATUS_TRANSFERIVEIS: readonly z.infer<typeof TicketStatusEnum>[] = [
  'ABERTO',
  'REABERTO',
  'EM_ANDAMENTO',
  'AGUARDANDO',
];

/** Status em que o chamado está na fila: qualquer Técnico do escopo pode assumi-lo ou transferi-lo. */
export const STATUS_NA_FILA: readonly z.infer<typeof TicketStatusEnum>[] = ['ABERTO', 'REABERTO'];

export const MAX_TRANSFERENCIA_OBSERVACAO_LENGTH = 500;

/** Transferência para a fila de outro Tipo de Ocorrência e/ou outra Unidade (MEL-04). */
export const transferTicketSchema = z.object({
  unidadeId: z.number().int().positive('Unidade inválida'),
  sectorId: z.number().int().positive('Tipo de ocorrência inválido'),
  problemTypeId: z.number().int().positive('Tipo de problema inválido'),
  observacao: z
    .string()
    .trim()
    .max(MAX_TRANSFERENCIA_OBSERVACAO_LENGTH, `A observação deve ter no máximo ${MAX_TRANSFERENCIA_OBSERVACAO_LENGTH} caracteres`)
    .optional(),
});
