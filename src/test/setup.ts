import '@testing-library/jest-dom';
import { API_URL, server } from './server';

// `import.meta.env` no existe en Jest: se sustituye el único módulo que lo lee.
jest.mock('@/shared/config/env', () => ({
  // `isDev` falso como en producción; las pruebas que lo necesiten lo cambian en el objeto.
  env: { apiUrl: API_URL, isDev: false },
}));

// Toda petición sin handler hace fallar la prueba.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// jsdom no implementa matchMedia: por defecto se simula un sistema en modo claro.
// Las pruebas que necesiten otra preferencia lo redefinen.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }),
});
