import { http, HttpResponse } from 'msw';
import type { SessionUserDto } from '@/features/auth/api-types';
import { apiUrl } from '@/test/server';

type AccountRequest = { method: string; path: string; body: unknown };

/** Respuesta de error con el formato del back. */
export function accountError(
  statusCode: number,
  code: string,
  message = 'Error',
  details?: { field: string; messages: string[] }[],
) {
  return HttpResponse.json({ statusCode, code, message, details }, { status: statusCode });
}

/**
 * Imitación con estado de la API de cuenta del perfil (`PATCH /me`, `/me/email`, `/me/password`,
 * `POST /auth/logout-all`, `POST /me/recovery-code`, `DELETE /me`). `requests` guarda cada cuerpo.
 */
export function createProfileAccountApi(me: SessionUserDto, recoveryCode = 'luna-tigre-47') {
  let current = { ...me };
  const requests: AccountRequest[] = [];
  const record = async (request: Request, path: string) => {
    const text = await request.text();
    requests.push({
      method: request.method,
      path,
      body: text ? (JSON.parse(text) as unknown) : null,
    });
  };

  const handlers = [
    http.patch(apiUrl('/me'), async ({ request }) => {
      await record(request, '/me');
      const { name } = requests[requests.length - 1].body as { name: string };
      current = { ...current, name };
      return HttpResponse.json(current);
    }),
    http.patch(apiUrl('/me/email'), async ({ request }) => {
      await record(request, '/me/email');
      const { email } = requests[requests.length - 1].body as { email: string };
      current = { ...current, email: email.toLowerCase() };
      return HttpResponse.json(current);
    }),
    http.patch(apiUrl('/me/password'), async ({ request }) => {
      await record(request, '/me/password');
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(apiUrl('/me/recovery-code'), async ({ request }) => {
      await record(request, '/me/recovery-code');
      return HttpResponse.json({ recoveryCode }, { status: 201 });
    }),
    http.post(apiUrl('/auth/logout-all'), async ({ request }) => {
      await record(request, '/auth/logout-all');
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete(apiUrl('/me'), async ({ request }) => {
      await record(request, '/me');
      return new HttpResponse(null, { status: 204 });
    }),
  ];

  const calls = (method: string, path: string) =>
    requests.filter((request) => request.method === method && request.path === path);

  return { handlers, requests, calls };
}
