/**
 * Função/cargo do usuário (MEL-07): texto livre com grafia contida. Irmão de `lib/local.ts`.
 *
 * O vocabulário é global, e não por Unidade: "Enfermeiro" é a mesma função em toda a rede, e os
 * relatórios comparam Unidades.
 */
import { prisma } from './prisma.js';

/** Cargos já usados, sem repetição por caixa e em ordem alfabética. */
export async function listarCargos(): Promise<string[]> {
  const linhas = await prisma.$queryRaw<Array<{ cargo: string }>>`
    SELECT min("cargo") AS "cargo" FROM "User" WHERE "cargo" IS NOT NULL GROUP BY lower("cargo")`;
  return linhas.map((l) => l.cargo).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Grafias gravadas que coincidem com o cargo, sem diferença de caixa; a mais antiga primeiro. */
export async function grafiasDoCargo(cargo: string, excetoUsuarioId = 0): Promise<string[]> {
  const linhas = await prisma.$queryRaw<Array<{ cargo: string }>>`
    SELECT "cargo" FROM "User" WHERE lower("cargo") = lower(${cargo}) AND "id" <> ${excetoUsuarioId}
    GROUP BY "cargo" ORDER BY min("id")`;
  return linhas.map((l) => l.cargo);
}

/** Espaços aparados e colapsados. */
export function normalizeCargo(valor: string): string {
  return valor.replace(/\s+/g, ' ').trim();
}

/**
 * Cargo a gravar: a grafia já usada, se houver; `null` quando vazio. `usuarioId` é quem está
 * sendo editado: a grafia que só ele usa não conta, senão seria impossível corrigir a caixa.
 */
export async function resolveCargo(valor: string | null, usuarioId?: number): Promise<string | null> {
  const normalizado = normalizeCargo(valor ?? '');
  if (normalizado === '') return null;
  return (await grafiasDoCargo(normalizado, usuarioId))[0] ?? normalizado;
}
