/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Vacía o sin definir: la API se llama en el mismo origen (`/api/v1`). */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Inyectadas por Vite con `define` (vite.config.ts) y, en Jest, como `globals` (jest.config.js).
/** Versión de `package.json` en el build (p. ej. `"0.6.0"`). */
declare const __APP_VERSION__: string;
/** 7 primeros caracteres de `VERCEL_GIT_COMMIT_SHA`; `null` fuera de Vercel (local, CI). */
declare const __APP_COMMIT__: string | null;
