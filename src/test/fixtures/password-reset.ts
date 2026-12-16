import { http, HttpResponse } from 'msw';
import type {
  PasswordResetConfirmDto,
  PasswordResetRequestDto,
  PasswordResetVerifyDto,
} from '@/features/account/password-reset-api';
import { apiUrl } from '@/test/server';

/*
 * Imitación de `POST /auth/password-reset/request`, `/verify` y `/confirm` (fase 6). Solo para las
 * pruebas.
 */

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

type VerifyOutcome = ConfirmOutcome | { kind: 'network-error' } | { kind: 'server-error' };

const invalidToken = () =>
  HttpResponse.json(
    errorBody(
      400,
      'PASSWORD_RESET_TOKEN_INVALID',
      'El enlace no es válido o ya caducó. Pide uno nuevo.',
    ),
    { status: 400 },
  );

function verifyResponse(outcome: VerifyOutcome) {
  switch (outcome.kind) {
    case 'invalid-token':
      return invalidToken();
    case 'rate-limited':
      return tooManyAttempts(outcome.retryAfterSeconds);
    case 'network-error':
      return HttpResponse.error();
    case 'server-error':
      return HttpResponse.json(errorBody(500, 'INTERNAL_ERROR', 'Algo salió mal.'), {
        status: 500,
      });
    case 'ok':
      return new HttpResponse(null, { status: 204 });
  }
}

/** `POST /auth/password-reset/verify` por defecto (en `server.ts`): el enlace es válido. */
export const passwordResetVerifyResolver = () => new HttpResponse(null, { status: 204 });

/**
 * Las tres rutas con el resultado pedido. `requests`, `verifies` y `confirms` guardan los cuerpos
 * recibidos. `verify` admite una lista: la llamada n usa el resultado n (el último se repite).
 */
export function createPasswordResetApi({
  request = { kind: 'ok' },
  verify = { kind: 'ok' },
  confirm = { kind: 'ok' },
}: {
  request?: ResetOutcome;
  verify?: VerifyOutcome | VerifyOutcome[];
  confirm?: ConfirmOutcome;
} = {}) {
  const requests: PasswordResetRequestDto[] = [];
  const verifies: PasswordResetVerifyDto[] = [];
  const confirms: PasswordResetConfirmDto[] = [];
  const verifyOutcomes = Array.isArray(verify) ? verify : [verify];
  const handlers = [
    http.post(apiUrl('/auth/password-reset/request'), async ({ request: req }) => {
      requests.push((await req.json()) as PasswordResetRequestDto);
      if (request.kind === 'rate-limited') return tooManyAttempts(request.retryAfterSeconds);
      return new HttpResponse(null, { status: 202 });
    }),
    http.post(apiUrl('/auth/password-reset/verify'), async ({ request: req }) => {
      verifies.push((await req.json()) as PasswordResetVerifyDto);
      const outcome = verifyOutcomes[Math.min(verifies.length, verifyOutcomes.length) - 1];
      return verifyResponse(outcome);
    }),
    http.post(apiUrl('/auth/password-reset/confirm'), async ({ request: req }) => {
      confirms.push((await req.json()) as PasswordResetConfirmDto);
      if (confirm.kind === 'rate-limited') return tooManyAttempts(confirm.retryAfterSeconds);
      if (confirm.kind === 'invalid-token') return invalidToken();
      return new HttpResponse(null, { status: 204 });
    }),
  ];
  return { handlers, requests, verifies, confirms };
}
