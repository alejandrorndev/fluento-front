import { MutationCache, QueryCache, QueryClient, type DefaultOptions } from '@tanstack/react-query';
import { endSession, isSessionLostError } from '@/features/auth/session';
import { ApiError } from '@/shared/api/api-error';

/**
 * Solo los fallos de red se reintentan solos, y una única vez.
 * Las mutaciones no se reintentan solas: el usuario decide (spec 5.4).
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  return failureCount < 1 && error instanceof ApiError && error.isNetworkError;
}

/**
 * Cliente de TanStack Query. Cualquier 401 de sesión (de una consulta o de una mutación) vacía la
 * caché y deja la sesión en `null`: el `AuthGate` vuelve a la Bienvenida.
 */
export function createQueryClient(
  defaultOptions: DefaultOptions = { queries: { retry: shouldRetry } },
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
