/**
 * Proteção contra força bruta no login (spec `auth`, "Proteção contra força bruta").
 *
 * Regra única para e-mails cadastrados (estado persistido em `User`) e não cadastrados (estado
 * em memória), para que as respostas não revelem se uma conta existe.
 */

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_LOCK_MS = 5 * 60 * 1000;
export const LOGIN_MAX_FAILURES = 5;

export const MSG_INVALID_CREDENTIALS = 'E-mail ou senha inválidos';
export const MSG_LOCKED = 'Muitas tentativas falhas. Tente novamente em 5 minutos.';
export const LOCKED_CODE = 'LOGIN_LOCKED';

export interface ThrottleState {
  failedLoginAttempts: number;
  lastFailedLoginAt: Date | null;
  lockedUntil: Date | null;
}

export const CLEAN_STATE: ThrottleState = {
  failedLoginAttempts: 0,
  lastFailedLoginAt: null,
  lockedUntil: null,
};

export function isLocked(state: ThrottleState, now: Date): boolean {
  return state.lockedUntil !== null && state.lockedUntil > now;
}

/**
 * Aplica uma falha de senha e devolve o novo estado.
 *
 * A contagem recomeça em 1 quando a falha anterior está fora da janela, ou quando um bloqueio
 * anterior já expirou; sem isso, a primeira falha depois do bloqueio bloquearia de novo na hora.
 */
export function registerFailure(
  state: ThrottleState,
  now: Date,
): ThrottleState & { locked: boolean; tentativasRestantes: number } {
  const lockExpired = state.lockedUntil !== null && state.lockedUntil <= now;
  const outsideWindow =
    state.lastFailedLoginAt === null || now.getTime() - state.lastFailedLoginAt.getTime() >= LOGIN_WINDOW_MS;

  const failedLoginAttempts = lockExpired || outsideWindow ? 1 : state.failedLoginAttempts + 1;
  const locked = failedLoginAttempts >= LOGIN_MAX_FAILURES;

  return {
    failedLoginAttempts,
    lastFailedLoginAt: now,
    lockedUntil: locked ? new Date(now.getTime() + LOGIN_LOCK_MS) : null,
    locked,
    tentativasRestantes: Math.max(LOGIN_MAX_FAILURES - failedLoginAttempts, 0),
  };
}

// ---------------------------------------------------------------------------
// E-mails não cadastrados: mesma regra, estado em memória (por instância).
// ---------------------------------------------------------------------------

const UNKNOWN_EMAILS_MAX = 10_000;
const unknownEmails = new Map<string, ThrottleState>();

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function getUnknownEmailState(email: string, now: Date): ThrottleState {
  const key = normalizeEmail(email);
  const state = unknownEmails.get(key);
  if (!state) return CLEAN_STATE;

  // Entrada vencida (fora da janela e sem bloqueio vigente) é descartada.
  const stale =
    !isLocked(state, now) &&
    (state.lastFailedLoginAt === null || now.getTime() - state.lastFailedLoginAt.getTime() >= LOGIN_WINDOW_MS);
  if (stale) {
    unknownEmails.delete(key);
    return CLEAN_STATE;
  }
  return state;
}

export function setUnknownEmailState(email: string, state: ThrottleState): void {
  const key = normalizeEmail(email);
  // Reinsere para que a ordem do Map reflita o uso mais recente.
  unknownEmails.delete(key);
  unknownEmails.set(key, {
    failedLoginAttempts: state.failedLoginAttempts,
    lastFailedLoginAt: state.lastFailedLoginAt,
    lockedUntil: state.lockedUntil,
  });
  while (unknownEmails.size > UNKNOWN_EMAILS_MAX) {
    const oldest = unknownEmails.keys().next().value;
    if (oldest === undefined) break;
    unknownEmails.delete(oldest);
  }
}

/** Só para os scripts de fumaça: limpa o estado em memória entre cenários. */
export function resetUnknownEmailsForTests(): void {
  unknownEmails.clear();
}
