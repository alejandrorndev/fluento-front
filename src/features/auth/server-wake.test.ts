import { ApiError, NETWORK_ERROR } from '@/shared/api/api-error';
import { createWakeRetry, WAKE_BUDGET_MS, wakeRetryDelay } from './server-wake';

const unavailable = new ApiError(503, 'SERVICE_UNAVAILABLE', 'Arrancando');

describe('wakeRetryDelay', () => {
  it('espera 3 s, 4 s y después 5 s', () => {
    expect([0, 1, 2, 3, 10].map(wakeRetryDelay)).toEqual([3000, 4000, 5000, 5000, 5000]);
  });
});

describe('createWakeRetry', () => {
  function setup() {
    let clock = 1_000_000;
    const retry = createWakeRetry(WAKE_BUDGET_MS, () => clock);
    return {
      retry,
      tick: (ms: number) => {
        clock += ms;
      },
    };
  }

  it.each([
    ['un error de red', new ApiError(0, NETWORK_ERROR, 'Sin red')],
    ['un 502', new ApiError(502, 'INTERNAL_ERROR', 'Bad Gateway')],
    ['un 503', unavailable],
    ['un 504', new ApiError(504, 'INTERNAL_ERROR', 'Gateway Timeout')],
  ])('reintenta %s', (_, error) => {
    expect(setup().retry(0, error)).toBe(true);
  });

  it.each([
    ['un 400', new ApiError(400, 'VALIDATION_ERROR', 'Mal')],
    ['un 403', new ApiError(403, 'FORBIDDEN', 'No')],
    ['un 404', new ApiError(404, 'NOT_FOUND', 'No está')],
    ['un 429', new ApiError(429, 'TOO_MANY_ATTEMPTS', 'Espera')],
    ['un 500', new ApiError(500, 'INTERNAL_ERROR', 'Falló')],
    ['un error que no es de la API', new Error('boom')],
  ])('no reintenta %s', (_, error) => {
    expect(setup().retry(0, error)).toBe(false);
  });

  it('deja de reintentar cuando el siguiente intento pasaría de ~90 s', () => {
    const { retry, tick } = setup();
    expect(retry(0, unavailable)).toBe(true);
    tick(WAKE_BUDGET_MS - 5000);
    expect(retry(5, unavailable)).toBe(true);
    tick(1);
    expect(retry(6, unavailable)).toBe(false);
  });

  it('un intento nuevo (failureCount 0) reinicia el reloj', () => {
    const { retry, tick } = setup();
    retry(0, unavailable);
    tick(WAKE_BUDGET_MS);
    expect(retry(20, unavailable)).toBe(false);
    expect(retry(0, unavailable)).toBe(true);
  });
});
