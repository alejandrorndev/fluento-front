import '@testing-library/jest-dom';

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
