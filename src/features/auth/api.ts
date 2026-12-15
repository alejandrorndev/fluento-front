import { ApiError } from '@/shared/api/api-error';
import { apiClient, request } from '@/shared/api/client';
import type {
  AuthUserDto,
  DefaultUserDto,
  GuestCreatedDto,
  RecoveryCodeDto,
  SessionUserDto,
} from './api-types';

type VoidResult = { error?: unknown; response: Response };

/** Para respuestas `204` sin cuerpo: `request` exige datos, así que el éxito se marca aquí. */
export async function sendVoid(call: () => Promise<VoidResult>): Promise<void> {
  await request(async () => {
    const result = await call();
    return result.response.ok
      ? { response: result.response, data: true }
      : { response: result.response, error: result.error };
  });
}

/** `GET /me`. Sin sesión (401) devuelve `null` en vez de lanzar. */
export async function fetchMe(): Promise<SessionUserDto | null> {
  try {
    return await request(() => apiClient.GET('/api/v1/me'));
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 401) return null;
    throw error;
  }
}

/** `POST /auth/guest`: crea el invitado, abre su sesión y devuelve el código (solo esta vez). */
export function createGuest(name: string): Promise<GuestCreatedDto> {
  return request(() => apiClient.POST('/api/v1/auth/guest', { body: { name } }));
}

/** `POST /auth/recover`: entra con el código de recuperación. */
export function recoverWithCode(code: string): Promise<AuthUserDto> {
  return request(() => apiClient.POST('/api/v1/auth/recover', { body: { code } }));
}

/** `GET /auth/default-user`: si se puede "Continuar como …". */
export function fetchDefaultUser(): Promise<DefaultUserDto> {
  return request(() => apiClient.GET('/api/v1/auth/default-user'));
}

/** `POST /auth/default-user/claim`: abre sesión como el usuario fijo. */
export function claimDefaultUser(): Promise<AuthUserDto> {
  return request(() => apiClient.POST('/api/v1/auth/default-user/claim'));
}

/** `POST /auth/logout` (204): borra la sesión actual y su cookie. */
export function logout(): Promise<void> {
  return sendVoid(() => apiClient.POST('/api/v1/auth/logout'));
}

/** `POST /me/recovery-code`: solo invitados; el código anterior deja de servir. */
export function regenerateRecoveryCode(): Promise<RecoveryCodeDto> {
  return request(() => apiClient.POST('/api/v1/me/recovery-code'));
}
