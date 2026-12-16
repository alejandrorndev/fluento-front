import { MutationCache, QueryCache, QueryClient, type DefaultOptions } from '@tanstack/react-query';
import { endSession, isSessionLostError } from '@/features/auth/session';
import { isTransientError } from '@/shared/api/api-error';

/** Reintentos de una consulta ante un fallo pasajero (red o 502/503/504). */
export const QUERY_RETRY_LIMIT = 3;

/**
 * Solo los fallos pasajeros (sin red, o 502/503/504 mientras el servidor despierta) se reintentan
 * solos, hasta `QUERY_RETRY_LIMIT` veces. Un 4xx (incluido el 401 de sesión) o un 500 no: repetir
 * daría lo mismo. Las mutaciones no se reintentan solas: el usuario decide (spec 5.4).
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  return failureCount < QUERY_RETRY_LIMIT && isTransientError(error);
}

/** Espera antes de cada reintento: 1 s, 2 s, 4 s… (máximo 8 s). */
export function retryDelay(attemptIndex: number): number {
  return Math.min(1000 * 2 ** attemptIndex, 8000);
}

/**
 * Cliente de TanStack Query. Cualquier 401 de sesión (de una consulta o de una mutación) vacía la
 * caché y deja la sesión en `null`: el `AuthGate` vuelve a la Bienvenida.
 */
export function createQueryClient(
  defaultOptions: DefaultOptions = { queries: { retry: shouldRetry, retryDelay } },
): QueryClient {
  const onError = (error: unknown) => {
    if (isSessionLostError(error)) endSession(queryClient);
  };
  const queryClient: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions,
  });
  return queryClient;
}
