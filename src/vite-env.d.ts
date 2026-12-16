/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Vacía o sin definir: la API se llama en el mismo origen (`/api/v1`). */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
