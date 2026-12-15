import type { ApiError } from '@/shared/api/api-error';
import { AuthErrorCode } from './api-types';

export const TOO_MANY_ATTEMPTS_MESSAGE = 'Demasiados intentos. Espera unos minutos.';

/** Mensaje para un error de las pantallas de sesión. */
export function authErrorMessage(error: ApiError): string {
  if (error.code === AuthErrorCode.TooManyAttempts) return TOO_MANY_ATTEMPTS_MESSAGE;
  return error.message;
}
