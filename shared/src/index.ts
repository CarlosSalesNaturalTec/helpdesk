import { z } from 'zod';
import { loginSchema, changePasswordSchema } from './schemas/auth.js';
import { userSchema, RoleEnum } from './schemas/user.js';
import { MANAGEABLE_ROLES, canManageRole } from './permissions.js';
import { unidadeSchema } from './schemas/unidade.js';
import { sectorSchema } from './schemas/sector.js';
import { problemTypeSchema } from './schemas/problem-type.js';
import {
  createTicketSchema,
  ticketStatusSchema,
  assignTicketSchema,
  satisfactionSchema,
  ticketQuerySchema,
  updateTicketLocalSchema,
  classificarUrgenciaSchema,
  transferTicketSchema,
  STATUS_TRANSFERIVEIS,
  STATUS_NA_FILA,
  MAX_TRANSFERENCIA_OBSERVACAO_LENGTH,
  URGENCIA_A_CLASSIFICAR,
  URGENCIA_A_CLASSIFICAR_LABEL,
  URGENCIA_LABELS,
  urgenciaLabel,
  urgenciaBadgeClass,
  TicketStatusEnum,
  NivelUrgenciaEnum,
  HistoryTypeEnum,
  STATUS_NAO_FECHADOS,
  STATUS_LABELS,
  STATUS_BADGE_CLASSES,
  statusLabel,
  statusBadgeClass,
  MIN_PENDENCIA_MOTIVO_LENGTH,
  MAX_PENDENCIA_MOTIVO_LENGTH,
  RESOLUCAO_TOLERANCIA_FUTURO_MS,
  FUSO_CLIENTE,
  formatarDataHora,
  validarHoraResolucao,
} from './schemas/ticket.js';
import {
  falhaReferenciaSchema,
  ConjuntoReferenciaEnum,
  TipoFalhaEnum,
  CODIGO_OCORRENCIA_ALFABETO,
  CODIGO_OCORRENCIA_TAMANHO,
} from './schemas/telemetria.js';

// Re-exporting schemas
export {
  loginSchema,
  changePasswordSchema,
  userSchema,
  RoleEnum,
  unidadeSchema,
  sectorSchema,
  problemTypeSchema,
  createTicketSchema,
  ticketStatusSchema,
  assignTicketSchema,
  satisfactionSchema,
  ticketQuerySchema,
  updateTicketLocalSchema,
  classificarUrgenciaSchema,
  transferTicketSchema,
  STATUS_TRANSFERIVEIS,
  STATUS_NA_FILA,
  MAX_TRANSFERENCIA_OBSERVACAO_LENGTH,
  URGENCIA_A_CLASSIFICAR,
  URGENCIA_A_CLASSIFICAR_LABEL,
  URGENCIA_LABELS,
  urgenciaLabel,
  urgenciaBadgeClass,
  TicketStatusEnum,
  NivelUrgenciaEnum,
  HistoryTypeEnum,
  STATUS_NAO_FECHADOS,
  STATUS_LABELS,
  STATUS_BADGE_CLASSES,
  statusLabel,
  statusBadgeClass,
  MIN_PENDENCIA_MOTIVO_LENGTH,
  MAX_PENDENCIA_MOTIVO_LENGTH,
  RESOLUCAO_TOLERANCIA_FUTURO_MS,
  FUSO_CLIENTE,
  formatarDataHora,
  validarHoraResolucao,
  MANAGEABLE_ROLES,
  canManageRole,
  falhaReferenciaSchema,
  ConjuntoReferenciaEnum,
  TipoFalhaEnum,
  CODIGO_OCORRENCIA_ALFABETO,
  CODIGO_OCORRENCIA_TAMANHO,
};

// Inferring TypeScript types
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UserInput = z.infer<typeof userSchema>;
export type UnidadeInput = z.infer<typeof unidadeSchema>;
export type SectorInput = z.infer<typeof sectorSchema>;
export type ProblemTypeInput = z.infer<typeof problemTypeSchema>;
export type RoleType = z.infer<typeof RoleEnum>;
export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type TicketStatusInput = z.infer<typeof ticketStatusSchema>;
export type AssignTicketInput = z.infer<typeof assignTicketSchema>;
export type SatisfactionInput = z.infer<typeof satisfactionSchema>;
export type TicketQueryInput = z.infer<typeof ticketQuerySchema>;
export type UpdateTicketLocalInput = z.infer<typeof updateTicketLocalSchema>;
export type TransferTicketInput = z.infer<typeof transferTicketSchema>;
export type TicketStatusType = z.infer<typeof TicketStatusEnum>;
export type NivelUrgenciaType = z.infer<typeof NivelUrgenciaEnum>;
export type HistoryTypeType = z.infer<typeof HistoryTypeEnum>;
export type FalhaReferenciaInput = z.infer<typeof falhaReferenciaSchema>;
export type ConjuntoReferencia = z.infer<typeof ConjuntoReferenciaEnum>;
export type ClassificarUrgenciaInput = z.infer<typeof classificarUrgenciaSchema>;

// Anexos (E2): tipos, limites e lotes, fonte única para backend e frontend.
export * from './schemas/anexo.js';

// Cadastro de Locais (MEL-08).
export * from './schemas/local.js';

// Listagem de usuários e cargo (MEL-07, MEL-09).
export { preferenciasAvisosSchema, usuarioQuerySchema, SituacaoUsuarioEnum, CARGO_MAX_LENGTH } from './schemas/user.js';
export type { SituacaoUsuario } from './schemas/user.js';
