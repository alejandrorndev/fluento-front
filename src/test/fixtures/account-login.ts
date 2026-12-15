import { http, HttpResponse } from 'msw';
import type { CredentialsDto, RegisterResponseDto } from '@/features/account/api-types';
import type { AchievementDto } from '@/features/achievements/api';
import type { SessionUserDto } from '@/features/auth/api-types';
import { registeredMe } from '@/test/fixtures/auth';
import { apiUrl } from '@/test/server';

/* Imitación de `POST /auth/login` y `POST /auth/register` (corte 15). Solo para las pruebas. */

/** Logro del registro. */
export const accountCreatedAchievement = {
  code: 'account-created',
  name: 'Cuenta creada',
  description: 'Crea tu cuenta para guardar tu progreso.',
  icon: '🔐',
} satisfies AchievementDto;

const errorBody = (statusCode: number, code: string, message: string) => ({
  statusCode,
  code,
  message,
});

type LoginOutcome =
  | { kind: 'ok'; user?: SessionUserDto }
  | { kind: 'invalid' }
  | { kind: 'rate-limited'; retryAfterSeconds?: number };

/** `POST /auth/login` con el resultado pedido. `requests` guarda los cuerpos recibidos. */
export function createLoginApi(outcome: LoginOutcome = { kind: 'ok' }) {
  const requests: CredentialsDto[] = [];
  const handlers = [
    http.post(apiUrl('/auth/login'), async ({ request }) => {
      requests.push((await request.json()) as CredentialsDto);
      if (outcome.kind === 'invalid') {
        return HttpResponse.json(
          errorBody(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.'),
          { status: 401 },
        );
      }
      if (outcome.kind === 'rate-limited') {
        return HttpResponse.json(errorBody(429, 'TOO_MANY_ATTEMPTS', 'Demasiados intentos.'), {
          status: 429,
          headers:
            outcome.retryAfterSeconds === undefined
              ? undefined
              : { 'Retry-After': String(outcome.retryAfterSeconds) },
        });
      }
      return HttpResponse.json({ user: outcome.user ?? registeredMe });
    }),
  ];
  return { handlers, requests };
}

type RegisterOutcome = { kind: 'ok'; base: SessionUserDto } | { kind: 'email-taken' };

/** `POST /auth/register`: convierte a `base` en registrado y devuelve el logro 🔐. */
export function createRegisterApi(outcome: RegisterOutcome) {
  const requests: CredentialsDto[] = [];
  const handlers = [
    http.post(apiUrl('/auth/register'), async ({ request }) => {
      const body = (await request.json()) as CredentialsDto;
      requests.push(body);
      if (outcome.kind === 'email-taken') {
        return HttpResponse.json(errorBody(409, 'EMAIL_TAKEN', 'Ese correo ya tiene una cuenta.'), {
          status: 409,
        });
      }
      const response: RegisterResponseDto = {
        user: { ...outcome.base, kind: 'registered', email: body.email, hasRecoveryCode: false },
        newAchievements: [accountCreatedAchievement],
      };
      return HttpResponse.json(response, { status: 201 });
    }),
  ];
  return { handlers, requests };
}
