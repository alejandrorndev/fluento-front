import { sendVoid } from '@/features/auth/api';
import { apiClient } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

/* Restablecer la contraseña por correo (fase 6). */

export type PasswordResetRequestDto = components['schemas']['PasswordResetRequestDto'];
export type PasswordResetConfirmDto = components['schemas']['PasswordResetConfirmDto'];
export type PasswordResetVerifyDto = components['schemas']['PasswordResetVerifyDto'];

/** Código del 400 de `confirm`: el token no existe, ya se usó o caducó. */
export const PASSWORD_RESET_TOKEN_INVALID = 'PASSWORD_RESET_TOKEN_INVALID';

/** Minutos que dura el enlace del correo (lo decide el back). */
export const RESET_LINK_MINUTES = 30;

/**
 * `POST /auth/password-reset/request` (202 sin cuerpo): responde igual exista o no la cuenta,
 * así que la pantalla nunca dice si el correo está registrado. 429 al pedir demasiados.
 */
export function requestPasswordReset(body: PasswordResetRequestDto): Promise<void> {
  return sendVoid(() => apiClient.POST('/api/v1/auth/password-reset/request', { body }));
}

/**
 * `POST /auth/password-reset/confirm` (204): cambia la contraseña y cierra todas las sesiones del
 * usuario; no abre una nueva. 400 `PASSWORD_RESET_TOKEN_INVALID` si el enlace no sirve.
 */
export function confirmPasswordReset(body: PasswordResetConfirmDto): Promise<void> {
  return sendVoid(() => apiClient.POST('/api/v1/auth/password-reset/confirm', { body }));
}

/**
 * `POST /auth/password-reset/verify` (204): comprueba el token del enlace sin gastarlo, para no
 * mostrar el formulario con un enlace que ya no sirve. 400 `PASSWORD_RESET_TOKEN_INVALID` si no
 * existe, ya se usó o caducó; 429 al comprobar demasiados.
 */
export function verifyPasswordReset(body: PasswordResetVerifyDto): Promise<void> {
  return sendVoid(() => apiClient.POST('/api/v1/auth/password-reset/verify', { body }));
}
