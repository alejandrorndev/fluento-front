import { http, HttpResponse } from 'msw';
import { ApiError } from '@/shared/api/api-error';
import { meHandler, registeredMe } from '@/test/fixtures/auth';
import { apiUrl, server } from '@/test/server';
import { fetchMe, logout, recoverWithCode } from './api';
import { isSessionLostError } from './session';

describe('api de sesión', () => {
  it('todas las llamadas envían la cookie (credentials: include)', async () => {
    // MSW reconstruye la petición; se mira la que arma el cliente antes de llegar a `fetch`.
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    server.use(meHandler(registeredMe));

    await expect(fetchMe()).resolves.toEqual(registeredMe);
    const sent = fetchSpy.mock.calls[0][0] as Request;
    expect(sent.credentials).toBe('include');
    fetchSpy.mockRestore();
  });

  it('GET /me sin sesión devuelve null en vez de lanzar', async () => {
    server.use(meHandler(null));
    await expect(fetchMe()).resolves.toBeNull();
  });

  it('logout acepta el 204 sin cuerpo', async () => {
    server.use(http.post(apiUrl('/auth/logout'), () => new HttpResponse(null, { status: 204 })));
    await expect(logout()).resolves.toBeUndefined();
  });

  it('solo los 401 de sesión cuentan como sesión perdida', () => {
    expect(isSessionLostError(new ApiError(401, 'UNAUTHENTICATED', 'x'))).toBe(true);
    expect(isSessionLostError(new ApiError(401, 'INVALID_RECOVERY_CODE', 'x'))).toBe(false);
    expect(isSessionLostError(new ApiError(401, 'INVALID_CREDENTIALS', 'x'))).toBe(false);
    expect(isSessionLostError(new ApiError(403, 'WRONG_PASSWORD', 'x'))).toBe(false);
  });
});

describe('Retry-After', () => {
  it('un 429 expone los segundos de Retry-After en el ApiError', async () => {
    server.use(
      http.post(apiUrl('/auth/recover'), () =>
        HttpResponse.json(
          { statusCode: 429, code: 'TOO_MANY_ATTEMPTS', message: 'Demasiados intentos.' },
          { status: 429, headers: { 'Retry-After': '120' } },
        ),
      ),
    );

    const error = await recoverWithCode('luna-tigre-47').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).retryAfterSeconds).toBe(120);
  });
});
