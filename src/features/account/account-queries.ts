import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import type { SessionUserDto } from '@/features/auth/api-types';
import { endSession, setSessionUser } from '@/features/auth/session';
import type { DashboardDto } from '@/features/dashboard/api';
import { dashboardQueryKey } from '@/features/dashboard/queries';
import type { ApiError } from '@/shared/api/api-error';
import {
  changeEmail,
  changePassword,
  deleteAccount,
  logoutAll,
  updateName,
} from './profile-account-api';
import type { ChangeEmailDto, ChangePasswordDto, DeleteAccountDto } from './profile-api-types';

/** Guarda el usuario de la sesión y lleva el nombre al panel, si está en caché. */
function storeUser(queryClient: QueryClient, user: SessionUserDto) {
  setSessionUser(queryClient, user);
  queryClient.setQueryData<DashboardDto>(dashboardQueryKey, (dashboard) =>
    dashboard ? { ...dashboard, user: { ...dashboard.user, name: user.name } } : dashboard,
  );
}

/** `PATCH /me` con el nombre. */
export function useUpdateName() {
  const queryClient = useQueryClient();
  return useMutation<SessionUserDto, ApiError, string>({
    mutationFn: updateName,
    onSuccess: (user) => storeUser(queryClient, user),
  });
}

/** `PATCH /me/email` (solo registrados). */
export function useChangeEmail() {
  const queryClient = useQueryClient();
  return useMutation<SessionUserDto, ApiError, ChangeEmailDto>({
    mutationFn: changeEmail,
    onSuccess: (user) => storeUser(queryClient, user),
  });
}

/** `PATCH /me/password`: esta sesión sigue y las demás se cierran. */
export function useChangePassword() {
  return useMutation<void, ApiError, ChangePasswordDto>({ mutationFn: changePassword });
}

/**
 * Tras perder la sesión a propósito (todos los dispositivos, cuenta borrada): se vacía la caché,
 * se vuelve al inicio y el `AuthGate` muestra la Bienvenida.
 */
function useLeaveSession() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return () => {
    endSession(queryClient);
    void navigate('/', { replace: true });
  };
}

/** `POST /auth/logout-all`: cierra todas las sesiones, también esta. */
export function useLogoutAll() {
  const leave = useLeaveSession();
  return useMutation<void, ApiError, void>({ mutationFn: logoutAll, onSuccess: leave });
}

/** `DELETE /me`: borra la cuenta y todo su progreso. */
export function useDeleteAccount() {
  const leave = useLeaveSession();
  return useMutation<void, ApiError, DeleteAccountDto>({
    mutationFn: deleteAccount,
    onSuccess: leave,
  });
}
