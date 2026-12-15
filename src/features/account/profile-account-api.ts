import { sendVoid } from '@/features/auth/api';
import { apiClient, request } from '@/shared/api/client';
import type { ChangeEmailDto, ChangePasswordDto, DeleteAccountDto } from './profile-api-types';

/*
 * Llamadas de la sección "Cuenta".
 * El código nuevo del invitado (`POST /me/recovery-code`) es del corte 14 (`@/features/auth`).
 */

/** `PATCH /me` con el nombre nuevo (ya recortado). */
export const updateName = (name: string) =>
  request(() => apiClient.PATCH('/api/v1/me', { body: { name } }));

/** `PATCH /me/email`: solo registrados. */
export const changeEmail = (body: ChangeEmailDto) =>
  request(() => apiClient.PATCH('/api/v1/me/email', { body }));

/** `PATCH /me/password`: cierra las demás sesiones. */
export const changePassword = (body: ChangePasswordDto) =>
  sendVoid(() => apiClient.PATCH('/api/v1/me/password', { body }));

/** `POST /auth/logout-all`: cierra todas las sesiones, también esta. */
export const logoutAll = () => sendVoid(() => apiClient.POST('/api/v1/auth/logout-all'));

/** `DELETE /me`: borra el usuario y todo su progreso. */
export const deleteAccount = (body: DeleteAccountDto) =>
  sendVoid(() => apiClient.DELETE('/api/v1/me', { body }));
