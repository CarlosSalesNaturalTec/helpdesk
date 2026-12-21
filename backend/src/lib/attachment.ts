/**
 * Anexos de chamados: leitura do multipart, validação e envio com desfazimento.
 *
 * Tipos e limites vêm do `@helpdesk/shared` (fonte única com o frontend). Um "envio" do usuário
 * pode chegar em mais de uma requisição (lotes, por causa do teto de 32 MiB do Cloud Run — design
 * da E2, D9); cada requisição respeita os mesmos limites.
 */
import { randomUUID } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import {
  ANEXO_MAX_POR_ENVIO,
  ANEXO_MSG_QUANTIDADE,
  ANEXO_MSG_TAMANHO,
  ANEXO_TIPOS_LABEL,
  validarArquivoAnexo,
} from '@helpdesk/shared';
import { salvarArquivo, apagarArquivo } from './storage.js';

export const ALLOWED_TYPES_LABEL = ANEXO_TIPOS_LABEL;

/** Erro de anexo já com o status HTTP da resposta. */
export class AnexoErro extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export interface ArquivoRecebido {
  nome: string;
  tipo: string;
  tamanho: number;
  conteudo: Buffer;
}

export interface AnexoEnviado {
  nome: string;
  tipo: string;
  tamanho: number;
  url: string;
}

/**
 * Lê uma requisição multipart: campos de texto e todos os arquivos (qualquer nome de campo —
 * `anexos`, repetível, ou o legado `anexo`). Partes de arquivo vazias são ignoradas.
 * Converte os erros de limite do plugin em `AnexoErro` 400.
 */
export async function lerMultipart(
  request: FastifyRequest,
): Promise<{ campos: Record<string, string>; arquivos: ArquivoRecebido[] }> {
  const campos: Record<string, string> = {};
  const arquivos: ArquivoRecebido[] = [];
  try {
    for await (const part of request.parts()) {
      if (part.type === 'file') {
        const chunks: Buffer[] = [];
        for await (const chunk of part.file) chunks.push(chunk);
        const conteudo = Buffer.concat(chunks);
        if (conteudo.length === 0 && !part.filename) continue;
        arquivos.push({
          nome: limparNome(part.filename || 'arquivo'),
          tipo: part.mimetype || '',
          tamanho: conteudo.length,
          conteudo,
        });
      } else {
        campos[part.fieldname] = String(part.value ?? '');
      }
    }
  } catch (err: any) {
    if (err?.code === 'FST_FILES_LIMIT') throw new AnexoErro(400, ANEXO_MSG_QUANTIDADE);
    if (err?.code === 'FST_REQ_FILE_TOO_LARGE') throw new AnexoErro(400, ANEXO_MSG_TAMANHO);
    if (err?.code === 'FST_INVALID_MULTIPART_CONTENT_TYPE') {
      throw new AnexoErro(400, 'A requisição deve ser enviada como multipart/form-data');
    }
    throw err;
  }
  return { campos, arquivos };
}

/** Valida quantidade, tipo e tamanho de todos os arquivos antes de qualquer envio. */
export function validarArquivos(arquivos: ArquivoRecebido[]): void {
  if (arquivos.length > ANEXO_MAX_POR_ENVIO) throw new AnexoErro(400, ANEXO_MSG_QUANTIDADE);
  for (const a of arquivos) {
    const erro = validarArquivoAnexo(a.tipo, a.tamanho);
    if (erro) throw new AnexoErro(400, erro);
  }
}

/**
 * Envia os arquivos de um chamado ao armazenamento. Se qualquer envio falhar, apaga os que já
 * subiram e lança `AnexoErro` 502 — nada fica pela metade.
 */
export async function enviarAnexos(ticketId: number, arquivos: ArquivoRecebido[]): Promise<AnexoEnviado[]> {
  const enviados: AnexoEnviado[] = [];
  try {
    for (const a of arquivos) {
      const url = await salvarArquivo(`tickets/${ticketId}/${randomUUID()}-${a.nome}`, a.conteudo, a.tipo);
      enviados.push({ nome: a.nome, tipo: a.tipo, tamanho: a.tamanho, url });
    }
    return enviados;
  } catch (err) {
    await apagarAnexos(enviados.map((e) => e.url));
    throw new AnexoErro(502, 'Falha ao enviar os anexos. Tente novamente.');
  }
}

/** Apaga arquivos do armazenamento sem propagar erro (limpeza de melhor esforço). */
export async function apagarAnexos(urls: string[]): Promise<void> {
  await Promise.all(urls.map((u) => apagarArquivo(u).catch(() => undefined)));
}

/** Nome seguro para o caminho do objeto: sem barras nem caracteres de controle, até 150 chars. */
function limparNome(nome: string): string {
  const base = nome.replace(/[\\/]/g, '_').replace(/[\u0000-\u001f]/g, '').trim();
  return (base || 'arquivo').slice(-150);
}
