import createClient from 'openapi-fetch';
import { env } from '@/shared/config/env';
import { apiErrorFromException, apiErrorFromResponse } from './api-error';
import type { paths } from './schema';

export const apiClient = createClient<paths>({
  baseUrl: env.apiUrl,
  // Se busca `fetch` en cada petición (no al crear el cliente) para que MSW pueda interceptarla.
  fetch: (request) => globalThis.fetch(request),
});

type FetchResult<T> = { data?: T; error?: unknown; response: Response };

/**
 * Ejecuta una llamada del cliente y devuelve sus datos.
 * Cualquier fallo (HTTP o de red) se lanza como `ApiError`.
 */
export async function request<T>(call: () => Promise<FetchResult<T>>): Promise<T> {
  let result: FetchResult<T>;
  try {
    result = await call();
  } catch (error) {
    throw apiErrorFromException(error);
  }
  if (!result.response.ok || result.data === undefined) {
    throw apiErrorFromResponse(result.response.status, result.error);
  }
  return result.data;
}
