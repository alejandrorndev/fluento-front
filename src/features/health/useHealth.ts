import { useQuery } from '@tanstack/react-query';
import { ApiError, apiErrorFromException, apiErrorFromResponse } from '@/shared/api/api-error';
import { apiClient } from '@/shared/api/client';
import type { components } from '@/shared/api/schema';

export type Health = components['schemas']['HealthResponseDto'];

/** Código propio del front para el 503 de salud: la API responde pero la base no. */
export const DATABASE_DOWN = 'DATABASE_DOWN';

export const healthQueryKey = ['health'] as const;

export async function fetchHealth(): Promise<Health> {
  let result;
  try {
    result = await apiClient.GET('/api/v1/health');
  } catch (error) {
    throw apiErrorFromException(error);
  }

  const { data, error, response } = result;
  if (data) return data;

  // El 503 de salud no usa el formato de errores: trae `{ status: "error", database: "down" }`.
  if (response.status === 503 && error?.database === 'down') {
    throw new ApiError(
      503,
      DATABASE_DOWN,
      'La API responde, pero la base de datos no está disponible.',
    );
  }
  throw apiErrorFromResponse(response.status, error);
}

export function useHealth() {
  return useQuery<Health, ApiError>({
    queryKey: healthQueryKey,
    queryFn: fetchHealth,
  });
}
