import { z } from 'zod';

export const LOCAL_MIN_LENGTH = 2;
export const LOCAL_MAX_LENGTH = 60;

/** Nome de um local: a mesma regra no cadastro e na descrição de um "Outro" no chamado. */
export const localNomeSchema = z
  .string()
  .transform((v) => v.replace(/\s+/g, ' ').trim())
  .pipe(
    z
      .string()
      .min(LOCAL_MIN_LENGTH, `O local deve ter no mínimo ${LOCAL_MIN_LENGTH} caracteres`)
      .max(LOCAL_MAX_LENGTH, `O local deve ter no máximo ${LOCAL_MAX_LENGTH} caracteres`),
  );

/** `unidadeId` só é escolhido pelo Admin; Diretor e Gestor criam na própria Unidade. */
export const criarLocalSchema = z.object({
  nome: localNomeSchema,
  unidadeId: z.number().int().positive('Unidade inválida').optional(),
});

export const editarLocalSchema = z
  .object({ nome: localNomeSchema.optional(), ativo: z.boolean().optional() })
  .refine((d) => d.nome !== undefined || d.ativo !== undefined, { message: 'Nada a alterar' });

export type CriarLocalInput = z.infer<typeof criarLocalSchema>;
export type EditarLocalInput = z.infer<typeof editarLocalSchema>;
