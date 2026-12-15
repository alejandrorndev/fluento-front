import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAchievementsReceived } from '@/features/achievements/queries';
import type { SessionUserDto } from '@/features/auth/api-types';
import { setSessionUser, startSession } from '@/features/auth/session';
import type { ApiError } from '@/shared/api/api-error';
import { login, register } from './api';
import type { CredentialsDto, RegisterResponseDto } from './api-types';

/**
 * Inicia sesión. Es otra persona (o la misma en otro navegador): se vacía toda la caché y `me`
 * queda con el usuario nuevo. `INVALID_CREDENTIALS` es 401 pero no cuenta como sesión perdida.
 */
export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation<SessionUserDto, ApiError, CredentialsDto>({
    mutationFn: login,
    onSuccess: (user) => startSession(queryClient, user),
  });
}

/**
 * Convierte al invitado en registrado. Es el mismo usuario con su progreso: basta poner al día
 * `me` y avisar del logro 🔐 (que además refresca logros y panel).
 */
export function useRegister() {
  const queryClient = useQueryClient();
  const achievementsReceived = useAchievementsReceived();
  return useMutation<RegisterResponseDto, ApiError, CredentialsDto>({
    mutationFn: register,
    onSuccess: ({ user, newAchievements }) => {
      setSessionUser(queryClient, user);
      achievementsReceived(newAchievements);
    },
  });
}
