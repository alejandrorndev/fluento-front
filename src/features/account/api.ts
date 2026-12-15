import type { SessionUserDto } from '@/features/auth/api-types';
import { apiClient, request } from '@/shared/api/client';
import type { CredentialsDto, RegisterResponseDto } from './api-types';

/* Login y registro (corte 15). `request` lee el `Retry-After` de un 429. */

/** `POST /auth/login`: cierra la sesión que hubiera (el invitado se conserva) y abre otra. */
export function login(body: CredentialsDto): Promise<SessionUserDto> {
  return request(() => apiClient.POST('/api/v1/auth/login', { body })).then(
    (result) => result.user,
  );
}

/** `POST /auth/register`: convierte al invitado actual en registrado. */
export function register(body: CredentialsDto): Promise<RegisterResponseDto> {
  return request(() => apiClient.POST('/api/v1/auth/register', { body }));
}
