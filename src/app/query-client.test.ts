import { ApiError, NETWORK_ERROR } from '@/shared/api/api-error';
import { shouldRetry } from './query-client';

describe('shouldRetry', () => {
  const networkError = new ApiError(0, NETWORK_ERROR, 'Sin conexión');

  it('reintenta una vez un error de red', () => {
    expect(shouldRetry(0, networkError)).toBe(true);
    expect(shouldRetry(1, networkError)).toBe(false);
  });

  it('no reintenta los errores del servidor', () => {
    expect(shouldRetry(0, new ApiError(500, 'INTERNAL_ERROR', 'Error'))).toBe(false);
  });
});
