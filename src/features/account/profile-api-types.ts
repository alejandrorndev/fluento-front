import type { components } from '@/shared/api/schema';

/* Tipos de la sección "Cuenta" (corte 15), generados del Swagger del back. */

type Schemas = components['schemas'];
export type ChangeEmailDto = Schemas['ChangeEmailDto'];
export type ChangePasswordDto = Schemas['ChangePasswordDto'];

export const DELETE_CONFIRM_WORD = 'BORRAR';

/** `DELETE /me`: los registrados mandan la contraseña; los invitados, la palabra BORRAR. */
export type DeleteAccountDto = Schemas['DeleteMeDto'];

export const AccountErrorCode = {
  WrongPassword: 'WRONG_PASSWORD',
  EmailTaken: 'EMAIL_TAKEN',
  NotRegistered: 'NOT_REGISTERED',
  AlreadyRegistered: 'ALREADY_REGISTERED',
  Validation: 'VALIDATION_ERROR',
} as const;

/** Límites que valida el back (contrato del corte 15: `UpdateMeDto.name` 2..30, recortado). */
export const NAME_MIN = 2;
export const NAME_MAX = 30;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
