import { useMutation, useQueryClient } from '@tanstack/react-query';
import { meQueryKey } from '@/features/auth/session';
import type { ApiError } from '@/shared/api/api-error';
import {
  confirmPasswordReset,
  requestPasswordReset,
  type PasswordResetConfirmDto,
  type PasswordResetRequestDto,
} from './password-reset-api';

/** Pide el enlace por correo. */
export function useRequestPasswordReset() {
  return useMutation<void, ApiError, PasswordResetRequestDto>({ mutationFn: requestPasswordReset });
}

/**
 * Cambia la contraseña con el token del enlace. El back cierra todas las sesiones de esa cuenta:
 * si este navegador tenía una, `me` se vuelve a pedir la próxima vez que se use.
 */
export function useConfirmPasswordReset() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, PasswordResetConfirmDto>({
    mutationFn: confirmPasswordReset,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: meQueryKey }),
  });
}
