import { z } from 'zod';

/** Origem de um anexo: evidências da abertura ou comprovação do serviço na conclusão (MEL-05). */
export const AnexoOrigemEnum = z.enum(['ABERTURA', 'CONCLUSAO']);
export type AnexoOrigem = z.infer<typeof AnexoOrigemEnum>;

/** Tipos MIME aceitos, em qualquer origem. Fonte única para o backend e o frontend. */
export const ANEXO_TIPOS_PERMITIDOS = [
  'image/jpeg',
  'image/png',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
] as const;

export const ANEXO_TIPOS_LABEL = 'JPG, PNG, PDF, DOC, DOCX, XLS, XLSX';

/** Valor do atributo `accept` do <input type="file">. */
export const ANEXO_EXTENSOES = '.jpg,.jpeg,.png,.pdf,.doc,.docx,.xls,.xlsx';

/** 5 MB por arquivo. */
export const ANEXO_MAX_BYTES = 5 * 1024 * 1024;

/** Até 10 arquivos por envio (decisão do cliente). */
export const ANEXO_MAX_POR_ENVIO = 10;

/**
 * Teto de bytes somados por requisição. O Cloud Run recusa requisições HTTP/1 acima de 32 MiB;
 * 25 MiB deixa folga para o envelope multipart. Um envio maior é dividido em lotes pelo cliente.
 */
export const ANEXO_MAX_BYTES_POR_REQUISICAO = 25 * 1024 * 1024;

export const ANEXO_MSG_TIPO = `Tipo de arquivo não permitido. Tipos aceitos: ${ANEXO_TIPOS_LABEL}`;
export const ANEXO_MSG_TAMANHO = 'O arquivo excede o tamanho máximo de 5 MB';
export const ANEXO_MSG_QUANTIDADE = `Envie no máximo ${ANEXO_MAX_POR_ENVIO} arquivos por vez`;

export function anexoTipoPermitido(tipo: string): boolean {
  return (ANEXO_TIPOS_PERMITIDOS as readonly string[]).includes(tipo);
}

/** Valida um arquivo; devolve a mensagem de erro ou null. */
export function validarArquivoAnexo(tipo: string, tamanho: number): string | null {
  if (!anexoTipoPermitido(tipo)) return ANEXO_MSG_TIPO;
  if (tamanho > ANEXO_MAX_BYTES) return ANEXO_MSG_TAMANHO;
  return null;
}

/**
 * Divide arquivos em lotes que respeitam o teto por requisição e o limite de quantidade,
 * preservando a ordem. Usado pelo frontend; puro para poder ser testado no backend.
 */
export function dividirEmLotes<T extends { size: number }>(
  arquivos: T[],
  maxBytes = ANEXO_MAX_BYTES_POR_REQUISICAO,
  maxArquivos = ANEXO_MAX_POR_ENVIO,
): T[][] {
  const lotes: T[][] = [];
  let atual: T[] = [];
  let soma = 0;
  for (const a of arquivos) {
    if (atual.length > 0 && (soma + a.size > maxBytes || atual.length >= maxArquivos)) {
      lotes.push(atual);
      atual = [];
      soma = 0;
    }
    atual.push(a);
    soma += a.size;
  }
  if (atual.length > 0) lotes.push(atual);
  return lotes;
}
