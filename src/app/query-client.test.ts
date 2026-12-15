import { ApiError, NETWORK_ERROR } from '@/shared/api/api-error';
import { createQueryClient, QUERY_RETRY_LIMIT, retryDelay, shouldRetry } from './query-client';

describe('shouldRetry', () => {
  const networkError = new ApiError(0, NETWORK_ERROR, 'Sin conexión');

  it.each([
    ['un error de red', networkError],
    ['un 502', new ApiError(502, 'INTERNAL_ERROR', 'Bad Gateway')],
    ['un 503', new ApiError(503, 'SERVICE_UNAVAILABLE', 'Arrancando')],
    ['un 504', new ApiError(504, 'INTERNAL_ERROR', 'Gateway Timeout')],
  ])(`reintenta %s hasta ${QUERY_RETRY_LIMIT} veces`, (_, error) => {
    expect(shouldRetry(0, error)).toBe(true);
    expect(shouldRetry(QUERY_RETRY_LIMIT - 1, error)).toBe(true);
    expect(shouldRetry(QUERY_RETRY_LIMIT, error)).toBe(false);
  });

  it.each([
    ['un 500', new ApiError(500, 'INTERNAL_ERROR', 'Error')],
    ['un 401 de sesión', new ApiError(401, 'UNAUTHENTICATED', 'Sin sesión')],
    ['un 404', new ApiError(404, 'NOT_FOUND', 'No está')],
    ['un 429', new ApiError(429, 'TOO_MANY_ATTEMPTS', 'Espera')],
  ])('no reintenta %s', (_, error) => {
    expect(shouldRetry(0, error)).toBe(false);
  });
});

describe('retryDelay', () => {
  it('espera 1 s, 2 s, 4 s… hasta 8 s', () => {
    expect([0, 1, 2, 3, 4].map(retryDelay)).toEqual([1000, 2000, 4000, 8000, 8000]);
  });
});

describe('createQueryClient', () => {
  const unavailable = new ApiError(503, 'SERVICE_UNAVAILABLE', 'Arrancando');

  afterEach(() => jest.useRealTimers());

  it('una consulta que falla con 503 se reintenta sola y se recupera', async () => {
    jest.useFakeTimers();
    const queryFn = jest
      .fn()
      .mockRejectedValueOnce(unavailable)
      .mockRejectedValueOnce(unavailable)
      .mockResolvedValue('ok');
    const result = createQueryClient().fetchQuery({ queryKey: ['x'], queryFn });

    await jest.advanceTimersByTimeAsync(1000 + 2000);

    await expect(result).resolves.toBe('ok');
    expect(queryFn).toHaveBeenCalledTimes(3);
  });

  it('un 401 de sesión no se reintenta y cierra la sesión', async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(['me'], { name: 'Ana' });
    const queryFn = jest.fn().mockRejectedValue(new ApiError(401, 'UNAUTHENTICATED', 'Sin sesión'));

    await expect(queryClient.fetchQuery({ queryKey: ['words'], queryFn })).rejects.toThrow();

    expect(queryFn).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(['me'])).toBeNull();
  });
});
