import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { meQueryKey } from '@/features/auth/session';
import type { ApiError } from '@/shared/api/api-error';
import {
  confirmPasswordReset,
  requestPasswordReset,
  verifyPasswordReset,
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

/**
 * Comprueba el token del enlace al abrir la página (no lo gasta). Una consulta por token: en
 * StrictMode el doble montaje comparte la misma petición. Sin reintentos automáticos ni al volver
 * a la pestaña (el usuario pulsa "Reintentar"), y `gcTime: 0` para que el token no se quede en la
 * caché al salir de la página. Con éxito devuelve `true` (una consulta no admite `undefined`).
 */
export function useVerifyPasswordReset(token: string | null) {
  return useQuery<true, ApiError>({
    queryKey: ['password-reset', 'verify', token],
    queryFn:
      token === null
        ? skipToken
        : async (): Promise<true> => {
            await verifyPasswordReset({ token });
            return true;
          },
    retry: false,
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
