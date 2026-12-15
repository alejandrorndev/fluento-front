import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { AppProviders } from '@/app/providers';
import { createQueryClient } from '@/app/query-client';
import type { SessionUserDto } from '@/features/auth/api-types';
import { meQueryKey } from '@/features/auth/session';
import { registeredMe } from './fixtures/auth';

type RenderWithProvidersOptions = Omit<RenderOptions, 'wrapper'> & {
  /** Ruta inicial del router en memoria. */
  route?: string;
  /** Rutas completas a usar; si no se dan, el elemento se monta en `route`. */
  routes?: RouteObject[];
  /**
   * Sesión con la que empieza la prueba (se siembra en la caché, así el `AuthGate` no espera).
   * - por defecto, `registeredMe`;
   * - un `SessionUserDto` (p. ej. `guestMe`), o `null` para empezar sin sesión;
   * - `'server'`: no se siembra y se pide `GET /me` al handler de MSW.
   */
  me?: SessionUserDto | null | 'server';
};

/**
 * Query client de las pruebas: sin reintentos y sin recolección de basura, pero con el manejo
 * global de 401 de la app (un 401 de sesión vacía la caché y vuelve a la Bienvenida).
 */
export function createTestQueryClient() {
  return createQueryClient({ queries: { retry: false, gcTime: Infinity } });
}

/** Monta la interfaz con los proveedores de la app: router en memoria y un query client sin reintentos. */
export function renderWithProviders(
  ui: ReactElement | null,
  { route = '/', routes, me = registeredMe, ...options }: RenderWithProvidersOptions = {},
) {
  const queryClient = createTestQueryClient();
  if (me !== 'server') queryClient.setQueryData(meQueryKey, me);
  const router = createMemoryRouter(routes ?? [{ path: route, element: ui }], {
    initialEntries: [route],
  });
  const result = render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
    options,
  );
  return { ...result, router, queryClient };
}
