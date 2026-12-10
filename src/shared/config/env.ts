/**
 * Único punto de acceso a las variables de entorno de Vite.
 * Las pruebas de Jest sustituyen este módulo con `jest.mock('@/shared/config/env')`.
 */
export const env = {
  apiUrl: import.meta.env.VITE_API_URL,
};
