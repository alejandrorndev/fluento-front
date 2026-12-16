import { http, HttpResponse } from 'msw';
import type {
  PasswordResetConfirmDto,
  PasswordResetRequestDto,
} from '@/features/account/password-reset-api';
import { apiUrl } from '@/test/server';

/* Imitación de `POST /auth/password-reset/request` y `/confirm` (fase 6). Solo para las pruebas. */

const errorBody = (statusCode: number, code: string, message: string) => ({
  statusCode,
  code,
  message,
});

const tooManyAttempts = (retryAfterSeconds?: number) =>
  HttpResponse.json(errorBody(429, 'TOO_MANY_ATTEMPTS', 'Demasiados intentos.'), {
    status: 429,
    headers:
      retryAfterSeconds === undefined ? undefined : { 'Retry-After': String(retryAfterSeconds) },
  });

type ResetOutcome = { kind: 'ok' } | { kind: 'rate-limited'; retryAfterSeconds?: number };

type ConfirmOutcome =
  { kind: 'ok' } | { kind: 'invalid-token' } | { kind: 'rate-limited'; retryAfterSeconds?: number };

/** Las dos rutas con el resultado pedido. `requests` y `confirms` guardan los cuerpos recibidos. */
export function createPasswordResetApi({
  request = { kind: 'ok' },
  confirm = { kind: 'ok' },
}: { request?: ResetOutcome; confirm?: ConfirmOutcome } = {}) {
  const requests: PasswordResetRequestDto[] = [];
  const confirms: PasswordResetConfirmDto[] = [];
  const handlers = [
    http.post(apiUrl('/auth/password-reset/request'), async ({ request: req }) => {
      requests.push((await req.json()) as PasswordResetRequestDto);
      if (request.kind === 'rate-limited') return tooManyAttempts(request.retryAfterSeconds);
      return new HttpResponse(null, { status: 202 });
    }),
    http.post(apiUrl('/auth/password-reset/confirm'), async ({ request: req }) => {
      confirms.push((await req.json()) as PasswordResetConfirmDto);
      if (confirm.kind === 'rate-limited') return tooManyAttempts(confirm.retryAfterSeconds);
      if (confirm.kind === 'invalid-token') {
        return HttpResponse.json(
          errorBody(
            400,
            'PASSWORD_RESET_TOKEN_INVALID',
            'El enlace no es válido o ya caducó. Pide uno nuevo.',
          ),
          { status: 400 },
        );
      }
      return new HttpResponse(null, { status: 204 });
    }),
  ];
  return { handlers, requests, confirms };
}
