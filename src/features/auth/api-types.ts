import type { components } from '@/shared/api/schema';

/* Tipos de la sesión y de los invitados (corte 14), generados del Swagger del back. */

type Schemas = components['schemas'];
/** `GET /me`: el usuario de la sesión. */
export type SessionUserDto = Schemas['MeDto'];
export type UserKind = SessionUserDto['kind'];
/** `POST /auth/guest` (201). El código se muestra una sola vez. */
export type GuestCreatedDto = Schemas['GuestCreatedDto'];
export type AuthUserDto = Schemas['AuthUserDto'];
export type DefaultUserDto = Schemas['DefaultUserDto'];
export type RecoveryCodeDto = Schemas['RecoveryCodeDto'];

export const AuthErrorCode = {
  Unauthenticated: 'UNAUTHENTICATED',
  InvalidRecoveryCode: 'INVALID_RECOVERY_CODE',
  InvalidCredentials: 'INVALID_CREDENTIALS',
  AlreadyRegistered: 'ALREADY_REGISTERED',
  TooManyAttempts: 'TOO_MANY_ATTEMPTS',
} as const;

/** Límites del nombre del invitado (los valida el back tras recortar). */
export const NAME_MIN = 2;
export const NAME_MAX = 30;
