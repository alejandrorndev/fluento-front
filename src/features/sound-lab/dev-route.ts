import type { RouteObject } from 'react-router';
import { env } from '@/shared/config/env';

// Dos guardas:
// - `env.isDev` (`import.meta.env.DEV`, en el módulo que Jest sustituye): la condición real.
// - `process.env.NODE_ENV`, que Vite sustituye por un literal ('development' en `pnpm dev`,
//   'production' en `vite build`): `env.isDev` no se resuelve al empaquetar y el `import()` dejaría
//   el chunk de la página en `dist/`; con el literal, el minificador borra la rama entera. No se usa
//   `import.meta` aquí porque Jest (CommonJS) no lo admite y las rutas se importan en las pruebas.
declare const process: { env: { NODE_ENV?: string } };

/** Ruta del laboratorio de sonidos (`/dev/sonidos`): solo en desarrollo, cargada con `lazy`. */
export const soundLabRoutes: RouteObject[] =
  process.env.NODE_ENV !== 'production' && env.isDev
    ? [
        {
          path: 'dev/sonidos',
          lazy: async () => ({ Component: (await import('./SoundLabPage')).SoundLabPage }),
        },
      ]
    : [];
