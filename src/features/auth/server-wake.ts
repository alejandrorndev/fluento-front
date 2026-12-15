import { isTransientError } from '@/shared/api/api-error';

/**
 * El back (Render Free) se duerme tras 15 min sin uso y tarda 30–60 s en arrancar. Mientras tanto
 * la primera llamada (`GET /me`) puede tardar, o fallar con un error de red o un 502/503/504 (la
 * pasarela de Vercel corta la espera). Estas reglas deciden cuándo seguir esperando.
 */

/** Sin respuesta tras este tiempo, la carga se muestra como "Despertando el servidor…". */
export const WAKE_SLOW_AFTER_MS = 2500;

/** Tiempo máximo reintentando, contado desde el primer fallo. Después, "Reintentar". */
export const WAKE_BUDGET_MS = 90_000;

/** Espera antes de cada reintento: 3 s, 4 s y luego 5 s. */
export function wakeRetryDelay(attemptIndex: number): number {
  return Math.min(3000 + attemptIndex * 1000, 5000);
}

/**
 * Política de reintento (`retry` de TanStack Query) para despertar el servidor: reintenta los
 * fallos pasajeros mientras no se pase `budgetMs` desde el primer fallo del intento actual. Cada
 * búsqueda nueva (p. ej. al pulsar "Reintentar") empieza con `failureCount` 0 y reinicia el reloj.
 */
export function createWakeRetry(budgetMs = WAKE_BUDGET_MS, now = () => Date.now()) {
  let firstFailureAt = 0;
  return (failureCount: number, error: unknown): boolean => {
    if (failureCount === 0) firstFailureAt = now();
    if (!isTransientError(error)) return false;
    return now() + wakeRetryDelay(failureCount) - firstFailureAt <= budgetMs;
  };
}
