import { z } from 'zod';

export const RoleEnum = z.enum(['SOLICITANTE', 'TECNICO', 'GESTOR', 'DIRETOR', 'ADMIN']);

// CPF: validação apenas de formato, sem conferência de dígitos verificadores —
// decisão registrada na change usuario-cpf-telefone.
const CPF_REGEX = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/;
// Telefone: somente dígitos, com DDD. 10 dígitos cobre fixo, 11 cobre celular.
const TELEFONE_REGEX = /^\d{10,11}$/;

export const CARGO_MAX_LENGTH = 60;

export const userSchema = z.object({
  nome: z.string().min(2, 'O nome deve ter no mínimo 2 caracteres'),
  cpf: z.string().regex(CPF_REGEX, 'CPF deve estar no formato 000.000.000-00'),
  telefone: z
    .string()
    .regex(TELEFONE_REGEX, 'Telefone deve conter apenas dígitos, com DDD (10 ou 11 dígitos)'),
  email: z.string().email('E-mail inválido'),
  role: RoleEnum,
  unidadeId: z.number().int().positive('Unidade inválida'),
  sectorId: z.number().int().positive('Área de atuação inválida').optional().nullable(),
  /** Função profissional, texto livre. Ausente = não altera; vazio ou nulo = sem cargo. */
  cargo: z
    .string()
    .transform((v) => v.replace(/\s+/g, ' ').trim())
    .pipe(z.string().max(CARGO_MAX_LENGTH, `A função deve ter no máximo ${CARGO_MAX_LENGTH} caracteres`))
    .nullable()
    .optional(),
  senha: z.string().min(6, 'A senha deve ter no mínimo 6 caracteres').optional(),
}).superRefine((data, ctx) => {
  // Mensagem única para os dois papéis: no cadastro de usuário o campo se chama
  // "Área de atuação" (design D5 da change usuarios-mascaras-reativar-excluir).
  if ((data.role === 'TECNICO' || data.role === 'GESTOR') && !data.sectorId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Área de atuação é obrigatória para Técnicos e Gestores',
      path: ['sectorId'],
    });
  }
});

/** Preferência da própria pessoa em `PATCH /api/notifications/preferencias`. */
export const preferenciasAvisosSchema = z.object({ avisosWhatsApp: z.boolean() });

export const SituacaoUsuarioEnum = z.enum(['ATIVO', 'INATIVO', 'BLOQUEADO']);

/** Parâmetro vazio na query string equivale a ausente. */
const vazioComoAusente = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), schema.optional());

/** Busca, filtros e paginação de `GET /api/usuarios`. */
export const usuarioQuerySchema = z.object({
  busca: vazioComoAusente(z.string().trim()),
  sectorId: vazioComoAusente(z.coerce.number().int().positive()),
  cargo: vazioComoAusente(z.string().trim()),
  role: vazioComoAusente(RoleEnum),
  situacao: vazioComoAusente(SituacaoUsuarioEnum),
  /** Honrado só para o Admin. */
  unidadeId: vazioComoAusente(z.coerce.number().int().positive()),
  pagina: z.coerce.number().int().positive().default(1),
  porPagina: z.coerce.number().int().positive().max(100).default(20),
});

export type SituacaoUsuario = z.infer<typeof SituacaoUsuarioEnum>;
