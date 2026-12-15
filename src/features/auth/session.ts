import type { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/shared/api/api-error';
import { AuthErrorCode, type SessionUserDto } from './api-types';

/** Usuario de la sesión: `SessionUserDto`, o `null` si no hay sesión. */
export const meQueryKey = ['me'] as const;

/** 401 que no significan "se perdió la sesión", sino "datos de entrada incorrectos". */
const CREDENTIAL_ERRORS: ReadonlySet<string> = new Set([
  AuthErrorCode.InvalidRecoveryCode,
  AuthErrorCode.InvalidCredentials,
]);

/** Un 401 de la API que indica que no hay sesión (expiró, se cerró en otro lado...). */
export function isSessionLostError(error: unknown): boolean {
  return (
    error instanceof ApiError && error.statusCode === 401 && !CREDENTIAL_ERRORS.has(error.code)
  );
}

/** Borra todo lo cacheado (consultas y mutaciones), salvo la consulta de la sesión. */
function clearUserData(queryClient: QueryClient) {
  queryClient.getMutationCache().clear();
  // Se conserva la consulta `me` (no se borra) para que el `AuthGate` se entere del cambio.
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== meQueryKey[0] });
}

/** Abre una sesión nueva: nada del usuario anterior queda en caché. */
export function startSession(queryClient: QueryClient, user: SessionUserDto) {
  clearUserData(queryClient);
  queryClient.setQueryData<SessionUserDto | null>(meQueryKey, user);
}

/** Cierra la sesión en la interfaz: vacía la caché y el `AuthGate` vuelve a la Bienvenida. */
export function endSession(queryClient: QueryClient) {
  queryClient.setQueryData<SessionUserDto | null>(meQueryKey, null);
  clearUserData(queryClient);
}

/** Actualiza el usuario de la sesión sin tocar el resto de la caché (p. ej. tras cambiar el nombre). */
export function setSessionUser(queryClient: QueryClient, user: Partial<SessionUserDto>) {
  queryClient.setQueryData<SessionUserDto | null>(meQueryKey, (current) =>
    current ? { ...current, ...user } : current,
  );
}
