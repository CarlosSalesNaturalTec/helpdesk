import { Storage } from '@google-cloud/storage';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';

/**
 * Armazenamento dos anexos de chamados.
 *
 * Produção usa o Google Cloud Storage (objetos públicos, decisão do cliente). O driver é escolhido
 * na primeira chamada:
 *  1. o driver injetado por `setStorageDriver()` — usado pelos roteiros de teste (`test-*.ts`);
 *  2. GCS, quando `GCS_BUCKET_NAME` está definido;
 *  3. pasta local, quando `ANEXOS_DIR_LOCAL` está definido — SÓ para desenvolvimento sem acesso
 *     ao GCS; os arquivos são servidos por `GET /dev-anexos/*` (ver index.ts);
 *  4. nenhum: as rotas de anexo respondem 500 "Configuração de armazenamento ausente".
 */
export interface StorageDriver {
  /** Grava o objeto e devolve a URL pela qual ele será aberto. */
  salvar(caminho: string, conteudo: Buffer, mimeType: string): Promise<string>;
  /** Apaga o objeto a partir da URL devolvida por `salvar`. Objeto inexistente não é erro. */
  apagar(url: string): Promise<void>;
}

let driverInjetado: StorageDriver | null = null;
let driverPadrao: StorageDriver | null | undefined;

export function setStorageDriver(driver: StorageDriver | null): void {
  driverInjetado = driver;
}

function gcsDriver(bucketName: string): StorageDriver {
  // Application Default Credentials: automáticas no Cloud Run.
  const bucket = new Storage().bucket(bucketName);
  const prefixo = `https://storage.googleapis.com/${bucketName}/`;
  return {
    async salvar(caminho, conteudo, mimeType) {
      const file = bucket.file(caminho);
      await file.save(conteudo, { contentType: mimeType, resumable: false });
      await file.makePublic();
      return prefixo + caminho;
    },
    async apagar(url) {
      const caminho = url.startsWith(prefixo) ? url.slice(prefixo.length) : url;
      try {
        await bucket.file(caminho).delete();
      } catch (err: any) {
        if (err?.code !== 404) throw err;
      }
    },
  };
}

export const DEV_ANEXOS_PREFIXO = '/dev-anexos/';

function localDriver(dir: string): StorageDriver {
  const base = path.resolve(dir);
  const urlBase = (process.env.API_PUBLIC_URL || `http://localhost:${process.env.PORT || 3001}`) + DEV_ANEXOS_PREFIXO;
  return {
    async salvar(caminho, conteudo) {
      const destino = path.join(base, caminho);
      await mkdir(path.dirname(destino), { recursive: true });
      await writeFile(destino, conteudo);
      return urlBase + caminho.split('/').map(encodeURIComponent).join('/');
    },
    async apagar(url) {
      if (!url.startsWith(urlBase)) return;
      const caminho = decodeURIComponent(url.slice(urlBase.length));
      const destino = path.resolve(base, caminho);
      if (destino.startsWith(base + path.sep)) await rm(destino, { force: true });
    },
  };
}

function driverAtual(): StorageDriver | null {
  if (driverInjetado) return driverInjetado;
  if (driverPadrao === undefined) {
    if (process.env.GCS_BUCKET_NAME) driverPadrao = gcsDriver(process.env.GCS_BUCKET_NAME);
    else if (process.env.ANEXOS_DIR_LOCAL) driverPadrao = localDriver(process.env.ANEXOS_DIR_LOCAL);
    else driverPadrao = null;
  }
  return driverPadrao;
}

export function armazenamentoConfigurado(): boolean {
  return driverAtual() !== null;
}

/** Grava um arquivo. Lança se o armazenamento não estiver configurado. */
export async function salvarArquivo(caminho: string, conteudo: Buffer, mimeType: string): Promise<string> {
  const driver = driverAtual();
  if (!driver) throw new Error('Armazenamento de anexos não configurado');
  return driver.salvar(caminho, conteudo, mimeType);
}

/** Apaga um arquivo pela URL gravada. */
export async function apagarArquivo(url: string): Promise<void> {
  const driver = driverAtual();
  if (!driver) throw new Error('Armazenamento de anexos não configurado');
  return driver.apagar(url);
}
