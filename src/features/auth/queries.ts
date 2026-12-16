import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '@/shared/api/api-error';
import {
  claimDefaultUser,
  createGuest,
  fetchDefaultUser,
  fetchMe,
  logout,
  recoverWithCode,
  regenerateRecoveryCode,
} from './api';
import type { AuthUserDto, GuestCreatedDto, RecoveryCodeDto, SessionUserDto } from './api-types';
import { createWakeRetry, wakeRetryDelay } from './server-wake';
import { endSession, meQueryKey, setSessionUser, startSession } from './session';

export const defaultUserQueryKey = ['auth', 'default-user'] as const;

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous' | 'error';

/**
 * Una sola política para toda la app: todas las llamadas a `useSession` comparten la consulta, y
 * la política guarda cuándo empezó a fallar el intento en curso.
 */
const meRetry = createWakeRetry();

/**
 * Sesión actual. `GET /me` se pide una vez; después solo cambia con las acciones de sesión
 * (`startSession`, `endSession`) o con un 401 de cualquier llamada.
 * Mientras el servidor despierta, los fallos pasajeros se reintentan durante ~90 s (`server-wake`).
 */
export function useSession() {
  const query = useQuery<SessionUserDto | null, ApiError>({
    queryKey: meQueryKey,
    queryFn: fetchMe,
    staleTime: Infinity,
    retry: meRetry,
    retryDelay: wakeRetryDelay,
  });
  const user = query.data ?? null;
  // Tras "Reintentar" la consulta sigue en error mientras vuelve a buscar: eso cuenta como carga.
  const status: SessionStatus =
    query.data !== undefined
      ? user
        ? 'authenticated'
        : 'anonymous'
      : query.isError && !query.isFetching
        ? 'error'
        : 'loading';
  return {
    status,
    user,
    /** Fallos seguidos del intento en curso: con alguno, el servidor está despertando. */
    failureCount: query.failureCount,
    isGuest: user?.kind === 'guest',
    isRegistered: user?.kind === 'registered',
    error: query.error,
    refetch: query.refetch,
  };
}

/** Usuario de la sesión. Solo dentro del `AuthGate`, donde siempre hay uno. */
export function useMe(): SessionUserDto {
  const { user } = useSession();
  if (!user) throw new Error('useMe necesita una sesión (úsalo dentro del AuthGate).');
  return user;
}

/** "Continuar como …": solo si el back tiene un usuario fijo disponible. */
export function useDefaultUser() {
  return useQuery({
    queryKey: defaultUserQueryKey,
    queryFn: fetchDefaultUser,
    staleTime: Infinity,
  });
}

/** Crea el invitado. Quien llama decide cuándo abrir la sesión (tras mostrar el código). */
export function useCreateGuest() {
  return useMutation<GuestCreatedDto, ApiError, string>({ mutationFn: createGuest });
}

export function useRecover() {
  const queryClient = useQueryClient();
  return useMutation<AuthUserDto, ApiError, string>({
    mutationFn: recoverWithCode,
    onSuccess: ({ user }) => startSession(queryClient, user),
  });
}

export function useClaimDefaultUser() {
  const queryClient = useQueryClient();
  return useMutation<AuthUserDto, ApiError, void>({
    mutationFn: claimDefaultUser,
    onSuccess: ({ user }) => startSession(queryClient, user),
  });
}

/** Cierra la sesión y vacía toda la caché. */
export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, void>({
    mutationFn: logout,
    onSuccess: () => endSession(queryClient),
  });
}

/** Genera un código nuevo (solo invitados). */
export function useRegenerateRecoveryCode() {
  const queryClient = useQueryClient();
  return useMutation<RecoveryCodeDto, ApiError, void>({
    mutationFn: regenerateRecoveryCode,
    onSuccess: () => setSessionUser(queryClient, { hasRecoveryCode: true }),
  });
}
