import type { ApiError } from '@/shared/api/api-error';

/** Ventana del límite de `POST /auth/recover` en el back (`authConfig.rateLimits.recover`). */
export const DEFAULT_RETRY_MINUTES = 15;

/** Aviso que acompaña al código cada vez que se muestra. */
export const RECOVERY_CODE_WARNING =
  'Guárdalo en un lugar seguro: con él recuperas tu progreso en otro navegador. No lo volveremos a mostrar.';

/**
 * Normaliza lo que escribe la persona (formato `palabra-palabra-palabra-NNNN`): sin tildes,
 * minúsculas; espacios, guiones bajos, puntos, comas o guiones repetidos se vuelven un solo guion,
 * y los dígitos separados se juntan (las palabras no llevan dígitos).
 * " Luna Tigre__Sol 47 21 " → "luna-tigre-sol-4721". No valida la forma: eso lo decide el back.
 */
export function normalizeRecoveryCode(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\s_.,/-]+/g, '-')
    .replace(/(\d)-(?=\d)/g, '$1')
    .replace(/^-+|-+$/g, '');
}

/**
 * Minutos que hay que esperar tras un 429: del `Retry-After` (`ApiError.retryAfterSeconds`, si el
 * cliente lo expone) o, si no, la ventana del back.
 */
export function retryAfterMinutes(error: ApiError): number {
  const seconds = (error as ApiError & { retryAfterSeconds?: unknown }).retryAfterSeconds;
  if (typeof seconds === 'number' && seconds > 0) return Math.ceil(seconds / 60);
  return DEFAULT_RETRY_MINUTES;
}

/** "Demasiados intentos, espera N minutos". */
export function tooManyAttemptsMessage(error: ApiError): string {
  const minutes = retryAfterMinutes(error);
  return `Demasiados intentos, espera ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`;
}
