import type { components } from '@/shared/api/schema';

/* Login y registro (corte 15), con los tipos generados del Swagger del back. */

type Schemas = components['schemas'];
export type CredentialsDto = Schemas['LoginDto'];
export type LoginResponseDto = Schemas['AuthUserDto'];
export type RegisterResponseDto = Schemas['RegisterResponseDto'];

export const LoginErrorCode = {
  InvalidCredentials: 'INVALID_CREDENTIALS',
  TooManyAttempts: 'TOO_MANY_ATTEMPTS',
  EmailTaken: 'EMAIL_TAKEN',
  AlreadyRegistered: 'ALREADY_REGISTERED',
  Validation: 'VALIDATION_ERROR',
} as const;

/** Límites que valida el back (corte 15). */
export const EMAIL_MAX = 254;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
