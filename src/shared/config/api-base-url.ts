/**
 * Base de las llamadas a la API a partir de `VITE_API_URL`.
 * - Con valor (desarrollo local): se usa tal cual, sin barra final (`http://localhost:3000`).
 * - Vacía o sin definir (producción en Vercel): `''`, así las llamadas van a `/api/v1/...` en el
 *   mismo origen y Vercel las reenvía al back (ver `vercel.json`). Al ser el mismo sitio, la cookie
 *   de sesión (`httpOnly`, `SameSite=Lax`) viaja sin problemas.
 */
export function resolveApiBaseUrl(raw: string | undefined): string {
  return (raw ?? '').trim().replace(/\/+$/, '');
}
