import { prisma } from '../lib/prisma.js';
import { EmailService } from './email.js';

/**
 * Avisos por WhatsApp via Z-API (MEL-12). Mesma postura do EmailService: sem configuração não chama
 * a rede, tem limite de tempo e nunca lança. Os logs não levam telefone nem a URL, que contém o token.
 *
 * A Z-API usa um número conectado por QR Code. Antes de cada leva a situação é consultada: com o
 * número desconectado nada é enviado (mensagens represadas sairiam em rajada na reconexão) e os
 * Admins são avisados por e-mail, no máximo uma vez a cada 24 h.
 */
const LIMITE_SITUACAO_MS = 1500;
const LIMITE_ENVIO_MS = 3000;
const INTERVALO_ALERTA_MS = 24 * 60 * 60 * 1000;

type Situacao = 'CONECTADO' | 'DESCONECTADO' | 'DESCONHECIDA';

// Lido a cada uso, e não na carga do módulo, para o roteiro de teste poder configurá-lo.
function config() {
  const { ZAPI_INSTANCE_ID, ZAPI_TOKEN, ZAPI_CLIENT_TOKEN, ZAPI_BASE_URL } = process.env;
  if (!ZAPI_INSTANCE_ID || !ZAPI_TOKEN || !ZAPI_CLIENT_TOKEN) return null;
  // trim(): um segredo gravado com quebra de linha no fim invalidaria a URL e o cabeçalho.
  const base = (ZAPI_BASE_URL || 'https://api.z-api.io').replace(/\/+$/, '');
  return {
    url: `${base}/instances/${ZAPI_INSTANCE_ID.trim()}/token/${ZAPI_TOKEN.trim()}`,
    headers: { 'Client-Token': ZAPI_CLIENT_TOKEN.trim(), 'Content-Type': 'application/json' },
  };
}
type Config = NonNullable<ReturnType<typeof config>>;

/** Só o tipo do erro: a mensagem do fetch pode trazer a URL. */
const tipoDoErro = (err: unknown) => (err instanceof Error ? err.name : 'erro');

/** `71999998888` → `5571999998888`. Nulo quando não é um telefone brasileiro com DDD. */
export function telefoneWhatsApp(telefone: string | null): string | null {
  const digitos = (telefone ?? '').replace(/\D/g, '');
  if (/^\d{10,11}$/.test(digitos)) return `55${digitos}`;
  return /^55\d{10,11}$/.test(digitos) ? digitos : null;
}

async function consultarSituacao({ url, headers }: Config): Promise<Situacao> {
  try {
    const res = await fetch(`${url}/status`, { headers, signal: AbortSignal.timeout(LIMITE_SITUACAO_MS) });
    // 4xx = credencial ou assinatura recusada; 429 e 5xx são passageiros.
    if (!res.ok) return res.status < 500 && res.status !== 429 ? 'DESCONECTADO' : 'DESCONHECIDA';
    const { connected } = (await res.json()) as { connected?: boolean };
    if (connected === undefined) return 'DESCONHECIDA';
    return connected ? 'CONECTADO' : 'DESCONECTADO';
  } catch (err) {
    console.error(`[WhatsAppService] Falha ao consultar a situação: ${tipoDoErro(err)}`);
    return 'DESCONHECIDA';
  }
}

async function alertarAdmins() {
  const agora = new Date();
  await prisma.whatsAppSituacao.createMany({ data: { id: 1 }, skipDuplicates: true });
  await prisma.whatsAppSituacao.updateMany({
    where: { id: 1, desconectadoDesde: null },
    data: { desconectadoDesde: agora },
  });
  // Gravação condicional: entre requisições e instâncias simultâneas, só uma alerta.
  const { count } = await prisma.whatsAppSituacao.updateMany({
    where: {
      id: 1,
      OR: [{ alertadoEm: null }, { alertadoEm: { lt: new Date(agora.getTime() - INTERVALO_ALERTA_MS) } }],
    },
    data: { alertadoEm: agora },
  });
  if (count === 0) return;
  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN', ativo: true },
    select: { email: true, nome: true },
  });
  await Promise.allSettled(admins.map((a) => EmailService.sendWhatsAppDesconectado(a.email, a.nome)));
}

export class WhatsAppService {
  static configurado(): boolean {
    return config() !== null;
  }

  /** Envia a mesma mensagem a cada telefone válido, uma vez por número. Nunca lança. */
  static async enviar(telefones: Array<string | null>, mensagem: string): Promise<void> {
    try {
      const numeros = [...new Set(telefones.map(telefoneWhatsApp).filter((n): n is string => n !== null))];
      if (numeros.length === 0) return;

      const cfg = config();
      if (!cfg) {
        console.log(`[WhatsAppService] Não configurado: ${numeros.length} aviso(s) não enviado(s)`);
        return;
      }

      const situacao = await consultarSituacao(cfg);
      if (situacao === 'DESCONECTADO') {
        console.error(`[WhatsAppService] Desconectado: ${numeros.length} aviso(s) não enviado(s)`);
        await alertarAdmins();
        return;
      }

      const envios = numeros.map(async (phone) => {
        try {
          const res = await fetch(`${cfg.url}/send-text`, {
            method: 'POST',
            headers: cfg.headers,
            body: JSON.stringify({ phone, message: mensagem }),
            signal: AbortSignal.timeout(LIMITE_ENVIO_MS),
          });
          if (!res.ok) console.error(`[WhatsAppService] Envio recusado: HTTP ${res.status}`);
          return res.ok;
        } catch (err) {
          console.error(`[WhatsAppService] Falha no envio: ${tipoDoErro(err)}`);
          return false;
        }
      });
      const enviados = (await Promise.all(envios)).filter(Boolean).length;
      console.log(`[WhatsAppService] ${enviados} de ${numeros.length} aviso(s) aceito(s)`);

      if (situacao === 'CONECTADO') {
        await prisma.whatsAppSituacao.updateMany({
          where: { id: 1, desconectadoDesde: { not: null } },
          data: { desconectadoDesde: null, alertadoEm: null },
        });
      }
    } catch (err) {
      console.error('[WhatsAppService] Erro inesperado:', tipoDoErro(err));
    }
  }
}
