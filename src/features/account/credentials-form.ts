import type { ApiError } from '@/shared/api/api-error';
import { EMAIL_MAX, LoginErrorCode, PASSWORD_MAX, PASSWORD_MIN } from './api-types';

export type CreateAccountValues = { email: string; password: string; confirm: string };
export type CreateAccountField = keyof CreateAccountValues;
export type CreateAccountErrors = Partial<Record<CreateAccountField, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string): string | undefined {
  const value = email.trim();
  if (!value) return 'Escribe tu correo.';
  if (value.length > EMAIL_MAX || !EMAIL_PATTERN.test(value)) {
    return 'Escribe un correo válido, como nombre@ejemplo.com.';
  }
  return undefined;
}

export type NewPasswordValues = { password: string; confirm: string };
export type NewPasswordErrors = Partial<Record<keyof NewPasswordValues, string>>;

/** Contraseña nueva y su confirmación, con las reglas del back (registro y restablecer). */
export function validateNewPassword(values: NewPasswordValues): NewPasswordErrors {
  const errors: NewPasswordErrors = {};
  if (values.password.length < PASSWORD_MIN) {
    errors.password = `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`;
  } else if (values.password.length > PASSWORD_MAX) {
    errors.password = `La contraseña puede tener como máximo ${PASSWORD_MAX} caracteres.`;
  }
  if (!values.confirm) errors.confirm = 'Repite la contraseña.';
  else if (values.confirm !== values.password) errors.confirm = 'Las contraseñas no coinciden.';
  return errors;
}

/** Las mismas reglas que el back para crear la cuenta. */
export function validateCreateAccount(values: CreateAccountValues): CreateAccountErrors {
  const errors: CreateAccountErrors = validateNewPassword(values);
  const email = validateEmail(values.email);
  return email ? { email, ...errors } : errors;
}

/** Minutos de espera para el aviso del 429, redondeando hacia arriba (mínimo 1). */
export function waitMinutes(retryAfterSeconds: number | null): number | null {
  if (retryAfterSeconds === null) return null;
  return Math.max(1, Math.ceil(retryAfterSeconds / 60));
}

export const INVALID_CREDENTIALS_MESSAGE = 'Correo o contraseña incorrectos.';
export const EMAIL_TAKEN_MESSAGE = 'Ese correo ya tiene una cuenta.';

/** Aviso de un 429 con los minutos del `Retry-After`, si vino. */
export function tooManyAttemptsMessage(error: ApiError): string {
  const minutes = waitMinutes(error.retryAfterSeconds ?? null);
  if (minutes === null) return 'Demasiados intentos, espera unos minutos.';
  return `Demasiados intentos, espera ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`;
}

/** Mensaje general de un fallo del login. */
export function loginErrorMessage(error: ApiError): string {
  if (error.code === LoginErrorCode.InvalidCredentials) return INVALID_CREDENTIALS_MESSAGE;
  if (error.statusCode === 429) return tooManyAttemptsMessage(error);
  return error.message;
}
