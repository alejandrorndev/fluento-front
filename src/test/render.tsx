import { QueryClient } from '@tanstack/react-query';
import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { AppProviders } from '@/app/providers';

type RenderWithProvidersOptions = Omit<RenderOptions, 'wrapper'> & {
  /** Ruta inicial del router en memoria. */
  route?: string;
  /** Rutas completas a usar; si no se dan, el elemento se monta en `route`. */
  routes?: RouteObject[];
};

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
}

/** Monta la interfaz con los proveedores de la app: router en memoria y un query client sin reintentos. */
export function renderWithProviders(
  ui: ReactElement | null,
  { route = '/', routes, ...options }: RenderWithProvidersOptions = {},
) {
  const queryClient = createTestQueryClient();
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
