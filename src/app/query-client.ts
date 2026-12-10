import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/shared/api/api-error';

/**
 * Solo los fallos de red se reintentan solos, y una única vez.
 * Las mutaciones no se reintentan solas: el usuario decide (spec 5.4).
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  return failureCount < 1 && error instanceof ApiError && error.isNetworkError;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry },
    },
  });
}
