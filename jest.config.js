import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

/** @type {import('jest').Config} */
const config = {
  // jsdom con las APIs de fetch de Node (Request, Response, TextEncoder...), que React Router necesita.
  testEnvironment: 'jest-fixed-jsdom',
  roots: ['<rootDir>/src'],
  // Lo que Vite inyecta con `define` (vite.config.ts): versión de package.json y, en las pruebas,
  // sin commit (cada prueba puede cambiar `globalThis.__APP_COMMIT__`).
  globals: { __APP_VERSION__: version, __APP_COMMIT__: null },
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  transform: {
    '^.+\\.(ts|tsx|js|jsx|mjs)$': [
      '@swc/jest',
      {
        jsc: {
          parser: { syntax: 'typescript', tsx: true },
          transform: {
            react: { runtime: 'automatic' },
            // react-router usa import.meta.hot (solo existe en Vite); en CommonJS no es válido.
            optimizer: { globals: { vars: { 'import.meta.hot': 'undefined' } } },
          },
        },
      },
    ],
  },
  // React Router, MSW y sus dependencias solo publican ESM: se transforman a CommonJS para Jest.
  transformIgnorePatterns: [
    'node_modules/(?!.*(react-router|@remix-run|cookie|msw|@mswjs|@open-draft|rettime|until-async|outvariant|headers-polyfill|is-node-process|tough-cookie|tldts))',
  ],
  moduleNameMapper: {
    '\\.(css)$': 'identity-obj-proxy',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  clearMocks: true,
  restoreMocks: true,
};

export default config;
