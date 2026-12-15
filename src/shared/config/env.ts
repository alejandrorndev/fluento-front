import { resolveApiBaseUrl } from './api-base-url';

/**
 * Único punto de acceso a las variables de entorno de Vite.
 * Las pruebas de Jest sustituyen este módulo con `jest.mock('@/shared/config/env')`.
 */
export const env = {
  /** Base de la API; `''` (mismo origen) si `VITE_API_URL` está vacía, como en Vercel. */
  apiUrl: resolveApiBaseUrl(import.meta.env.VITE_API_URL),
};
