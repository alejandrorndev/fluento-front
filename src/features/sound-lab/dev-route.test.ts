import type { RouteObject } from 'react-router';

declare const process: { env: { NODE_ENV?: string } };

/** Todas las rutas (con hijas) aplanadas. */
const flatten = (routes: RouteObject[]): RouteObject[] =>
  routes.flatMap((route) => [route, ...flatten(route.children ?? [])]);

/** Carga de cero `dev-route` y las rutas de la app con `env.isDev` dado. */
async function loadRoutes(isDev: boolean) {
  let loaded: { soundLabRoutes: RouteObject[]; routes: RouteObject[] } | undefined;
  await jest.isolateModulesAsync(async () => {
    jest.doMock('@/shared/config/env', () => ({ env: { apiUrl: '', isDev } }));
    loaded = {
      soundLabRoutes: (await import('./dev-route')).soundLabRoutes,
      routes: (await import('@/app/routes')).routes,
    };
  });
  return loaded!;
}

const hasSoundLab = (routes: RouteObject[]) =>
  flatten(routes).some((route) => route.path === 'dev/sonidos');

describe('ruta del laboratorio de sonidos', () => {
  const nodeEnv = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = nodeEnv;
  });

  it('no existe cuando DEV es falso', async () => {
    const { soundLabRoutes, routes } = await loadRoutes(false);

    expect(soundLabRoutes).toEqual([]);
    expect(hasSoundLab(routes)).toBe(false);
  });

  it('no existe en un build de producción aunque DEV fuera verdadero', async () => {
    process.env.NODE_ENV = 'production';

    expect((await loadRoutes(true)).soundLabRoutes).toEqual([]);
  });

  it('en desarrollo existe `/dev/sonidos` y carga la página con lazy', async () => {
    const { soundLabRoutes, routes } = await loadRoutes(true);

    expect(hasSoundLab(routes)).toBe(true);
    const [route] = soundLabRoutes;
    expect(route.element).toBeUndefined();
    const lazy = route.lazy as () => Promise<{ Component: unknown }>;
    const { Component } = await lazy();
    expect(typeof Component).toBe('function');
  });
});
