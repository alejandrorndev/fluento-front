# fluento-front

Aplicación web de Fluento, una app gamificada para aprender inglés.

- Backend y specs: https://github.com/alejandrorndev/fluento-back

Hecha con Vite, React, TypeScript, Tailwind CSS, React Router y TanStack Query. Las pruebas usan Jest, Testing Library y MSW.

## Requisitos

- Node 24 (ver `.nvmrc`).
- pnpm 11 (la versión exacta está en `packageManager` de `package.json`; con Corepack basta `corepack enable`).
- El backend [`fluento-back`](https://github.com/alejandrorndev/fluento-back) en marcha para usar la app y para regenerar los tipos de la API. No hace falta para compilar ni para las pruebas.

## Variables de entorno

Copia `.env.example` a `.env`:

```bash
cp .env.example .env
```

| Variable       | Ejemplo                 | Descripción                                            |
| -------------- | ----------------------- | ------------------------------------------------------ |
| `VITE_API_URL` | `http://localhost:3000` | URL base del backend, sin `/api/v1` y sin barra final. |

La variable solo se lee en `src/shared/config/env.ts`; las pruebas sustituyen ese módulo.

## Arranque local

```bash
pnpm install
pnpm gen:api   # con el backend encendido; regenera los tipos de la API
pnpm dev       # http://localhost:5173
```

Con el backend y su base de datos arriba, la pantalla de inicio muestra "Todo listo".

## Scripts

| Script              | Qué hace                                                                     |
| ------------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`          | Servidor de desarrollo de Vite.                                              |
| `pnpm build`        | Comprueba los tipos (`tsc -b`) y genera la versión de producción en `dist/`. |
| `pnpm preview`      | Sirve localmente el contenido de `dist/`.                                    |
| `pnpm gen:api`      | Regenera `src/shared/api/schema.d.ts` desde el Swagger del backend.          |
| `pnpm lint`         | ESLint.                                                                      |
| `pnpm format`       | Formatea el código con Prettier.                                             |
| `pnpm format:check` | Comprueba el formato sin modificar archivos.                                 |
| `pnpm test`         | Pruebas con Jest.                                                            |
| `pnpm test:watch`   | Pruebas en modo observación.                                                 |

## Tipos de la API (`gen:api`)

`src/shared/api/schema.d.ts` se **genera** con `openapi-typescript` a partir de `${VITE_API_URL}/api/docs-json` (si la variable no está en el entorno ni en `.env`, se usa `http://localhost:3000`). No se edita a mano.

El archivo **se versiona** para que el front compile y pase las pruebas sin el backend encendido. Cuando cambie la API:

1. Arranca el backend.
2. Ejecuta `pnpm gen:api`.
3. Haz commit del `schema.d.ts` actualizado junto con el código que lo usa.

Si la API no cambió, `pnpm gen:api` no produce diferencias. El archivo está excluido de Prettier para que quede exactamente como lo genera la herramienta.

El cliente tipado está en `src/shared/api/client.ts` (`openapi-fetch`). Todo fallo se convierte en `ApiError` (`statusCode`, `code`, `message`) en `src/shared/api/api-error.ts`; los fallos de red usan el código `NETWORK_ERROR` y se reintentan solos una vez.

## Estructura

```
src/
  app/          proveedores, rutas y layout
  features/     una carpeta por funcionalidad (dashboard, study, vocabulary, health…)
  shared/
    api/        cliente, tipos generados y ApiError
    config/     acceso a variables de entorno
    lib/        utilidades sin interfaz (fechas)
    ui/         componentes reutilizables
  test/         configuración de Jest, servidor de MSW y helper de render
```
