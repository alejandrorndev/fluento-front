import { http, HttpResponse } from 'msw';
import type { DefaultUserDto, GuestCreatedDto, SessionUserDto } from '@/features/auth/api-types';
import { apiUrl } from '@/test/server';

/** Usuario por defecto de las pruebas: registrado, con el nivel ya elegido. */
export const registeredMe: SessionUserDto = {
  name: 'Estudiante',
  cefrLevel: 'A1',
  levelChosen: true,
  levelSource: null,
  levelChosenAt: null,
  kind: 'registered',
  email: 'estudiante@example.com',
  hasRecoveryCode: false,
};

/** Invitado con su código de recuperación. */
export const guestMe: SessionUserDto = {
  name: 'Estudiante',
  cefrLevel: 'A1',
  levelChosen: true,
  levelSource: null,
  levelChosenAt: null,
  kind: 'guest',
  email: null,
  hasRecoveryCode: true,
};

/** Cuerpo y estado de un 401 de sesión, como lo manda el back. */
export function unauthenticatedResponse() {
  return HttpResponse.json(
    { statusCode: 401, code: 'UNAUTHENTICATED', message: 'Inicia sesión para continuar.' },
    { status: 401 },
  );
}

/** `GET /me`: con `null` responde 401 (sin sesión). */
export function meHandler(me: SessionUserDto | null = registeredMe) {
  return http.get(apiUrl('/me'), () => (me ? HttpResponse.json(me) : unauthenticatedResponse()));
}

/** `GET /auth/default-user`. Por defecto no hay usuario fijo disponible. */
export function defaultUserHandler(dto: DefaultUserDto = { available: false, name: null }) {
  return http.get(apiUrl('/auth/default-user'), () => HttpResponse.json(dto));
}

type AuthApiOptions = {
  /** Sesión inicial; `null` = sin sesión. */
  me?: SessionUserDto | null;
  /** Código que devuelve `POST /auth/guest`. */
  recoveryCode?: string;
  /** Códigos aceptados por `POST /auth/recover`, con el usuario al que llevan. */
  validCodes?: Record<string, SessionUserDto>;
  defaultUser?: DefaultUserDto;
};

/**
 * Imitación con estado de la sesión: `/me`, `/auth/guest`, `/auth/recover`, `/auth/default-user`,
 * `/auth/default-user/claim`, `/auth/logout` y `/me/recovery-code`.
 * `requests` guarda método, ruta y cuerpo de cada mutación.
 */
export function createAuthApi({
  me = null,
  recoveryCode = 'luna-tigre-47',
  validCodes = {},
  defaultUser = { available: false, name: null },
}: AuthApiOptions = {}) {
  let current: SessionUserDto | null = me;
  const requests: { method: string; path: string; body: unknown }[] = [];

  const record = async (request: Request, path: string) => {
    const text = await request.text();
    requests.push({ method: request.method, path, body: text ? JSON.parse(text) : undefined });
  };

  const handlers = [
    http.get(apiUrl('/me'), () =>
      current ? HttpResponse.json(current) : unauthenticatedResponse(),
    ),
    http.get(apiUrl('/auth/default-user'), () => HttpResponse.json(defaultUser)),
    http.post(apiUrl('/auth/guest'), async ({ request }) => {
      await record(request, '/auth/guest');
      const { name } = requests[requests.length - 1].body as { name: string };
      current = {
        name,
        cefrLevel: 'A1',
        levelChosen: false,
        levelSource: null,
        levelChosenAt: null,
        kind: 'guest',
        email: null,
        hasRecoveryCode: true,
      };
      const body: GuestCreatedDto = { user: current, recoveryCode };
      return HttpResponse.json(body, { status: 201 });
    }),
    http.post(apiUrl('/auth/recover'), async ({ request }) => {
      await record(request, '/auth/recover');
      const { code } = requests[requests.length - 1].body as { code: string };
      const user = validCodes[code.trim().toLowerCase()];
      if (!user) {
        return HttpResponse.json(
          {
            statusCode: 401,
            code: 'INVALID_RECOVERY_CODE',
            message: 'El código de recuperación no es válido.',
          },
          { status: 401 },
        );
      }
      current = user;
      return HttpResponse.json({ user });
    }),
    http.post(apiUrl('/auth/default-user/claim'), async ({ request }) => {
      await record(request, '/auth/default-user/claim');
      if (!defaultUser.available) {
        return HttpResponse.json(
          { statusCode: 404, code: 'DEFAULT_USER_NOT_AVAILABLE', message: 'No disponible.' },
          { status: 404 },
        );
      }
      current = { ...guestMe, name: defaultUser.name ?? 'Estudiante' };
      return HttpResponse.json({ user: current });
    }),
    http.post(apiUrl('/auth/logout'), async ({ request }) => {
      await record(request, '/auth/logout');
      current = null;
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(apiUrl('/me/recovery-code'), async ({ request }) => {
      await record(request, '/me/recovery-code');
      if (!current) return unauthenticatedResponse();
      if (current.kind === 'registered') {
        return HttpResponse.json(
          { statusCode: 409, code: 'ALREADY_REGISTERED', message: 'Ya tienes cuenta.' },
          { status: 409 },
        );
      }
      return HttpResponse.json({ recoveryCode }, { status: 201 });
    }),
  ];

  return {
    handlers,
    requests,
    getMe: () => current,
    setMe: (next: SessionUserDto | null) => {
      current = next;
    },
  };
}
