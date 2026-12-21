/**
 * Leitura local da validade da sessão (design D5).
 *
 * Decodifica só o payload do JWT, sem verificar a assinatura: serve apenas para decidir se
 * vale a pena disparar consultas ou se o usuário deve ir direto ao Login. Quem autoriza
 * continua sendo o servidor.
 */

/** Instante de expiração do token, em milissegundos, ou null se ilegível. */
export function getTokenExpiry(token: string): number | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')));
    return typeof json.exp === 'number' ? json.exp * 1000 : null;
  } catch {
    return null;
  }
}

/** Token vencido (ou ilegível) segundo o relógio do navegador. */
export function isTokenExpired(token: string, now: number = Date.now()): boolean {
  const exp = getTokenExpiry(token);
  return exp === null || exp <= now;
}

/** Id do usuário lido do payload, sem verificação — só para o registro diagnóstico. */
export function getTokenUserId(token: string): number | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')));
    return typeof json.id === 'number' && json.id > 0 ? json.id : null;
  } catch {
    return null;
  }
}
