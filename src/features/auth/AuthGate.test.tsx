import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { routes } from '@/app/routes';
import { dashboardQueryKey } from '@/features/dashboard/queries';
import {
  createAuthApi,
  guestMe,
  registeredMe,
  unauthenticatedResponse,
} from '@/test/fixtures/auth';
import { createProfileApi } from '@/test/fixtures/profile';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { LogoutButton } from './LogoutButton';
import { AuthGate } from './AuthGate';
import { WAKE_BUDGET_MS, WAKE_SLOW_AFTER_MS } from './server-wake';
import { meQueryKey } from './session';

const welcomeHeading = () => screen.findByRole('heading', { name: '¿Cómo te llamas?' });
const greeting = (name = 'Estudiante') => screen.findByRole('heading', { name: `¡Hola, ${name}!` });

/** La app completa, sin sesión sembrada: el `AuthGate` pregunta `GET /me` a la imitación. */
function renderApp(api: ReturnType<typeof createAuthApi>, route = '/') {
  server.use(...api.handlers);
  return renderWithProviders(null, { route, routes, me: 'server' });
}

describe('AuthGate', () => {
  it('sin sesión (401) muestra la Bienvenida a pantalla completa, sin el armazón', async () => {
    renderApp(createAuthApi({ me: null }), '/vocabulary');

    expect(await welcomeHeading()).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Principal' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Tu nombre')).toHaveAttribute('autocomplete', 'given-name');
    expect(screen.getByRole('button', { name: 'Tengo un código' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ya tengo cuenta' })).toHaveAttribute('href', '/login');
    // Sin usuario fijo disponible no se ofrece "Continuar como …".
    expect(screen.queryByRole('button', { name: /Continuar como/ })).not.toBeInTheDocument();
  });

  it('con sesión muestra la app', async () => {
    renderApp(createAuthApi({ me: registeredMe }));

    expect(await greeting()).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBeInTheDocument();
  });

  describe('servidor dormido (Render tarda en despertar)', () => {
    const wakingHeading = 'Despertando el servidor…';
    const errorHeading = 'No pudimos conectar con Fluento.';

    // Se guarda antes de falsear los temporizadores: da una vuelta real del bucle de eventos.
    const realSetTimeout = globalThis.setTimeout;
    const realTick = () => new Promise((resolve) => realSetTimeout(resolve, 0));

    // Temporizadores falsos, salvo las microtareas que necesitan MSW y las promesas.
    beforeEach(() => jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask'] }));
    afterEach(() => jest.useRealTimers());

    /**
     * Avanza el reloj por pasos: entre paso y paso se deja correr una vuelta real del bucle de
     * eventos para que MSW conteste la petición en curso antes de que venza el siguiente reintento.
     */
    async function advance(ms: number, step = 1000) {
      for (let elapsed = 0; elapsed <= ms; elapsed += step) {
        await act(async () => {
          await jest.advanceTimersByTimeAsync(Math.min(step, ms - elapsed));
          await realTick();
        });
      }
    }
    const unavailable = () =>
      HttpResponse.json(
        { statusCode: 503, code: 'SERVICE_UNAVAILABLE', message: 'Arrancando' },
        { status: 503 },
      );

    /** `GET /me` responde con `respond(n)` en la llamada n (desde 1). */
    function serveMe(respond: (call: number) => Response | Promise<Response>) {
      let calls = 0;
      server.use(http.get(apiUrl('/me'), () => respond(++calls)));
      renderWithProviders(null, { routes, me: 'server' });
      return { calls: () => calls };
    }

    it('si /me tarda, explica que el servidor despierta y luego entra', async () => {
      serveMe(async () => {
        await delay(6000);
        return HttpResponse.json(registeredMe);
      });

      await advance(WAKE_SLOW_AFTER_MS - 100);
      expect(screen.queryByRole('heading', { name: wakingHeading })).not.toBeInTheDocument();

      await advance(200);
      const heading = screen.getByRole('heading', { name: wakingHeading });
      expect(heading).toHaveFocus();
      expect(screen.getByText(/La primera visita del día tarda hasta un minuto/)).toBeVisible();
      expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
      expect(screen.getByRole('status')).toHaveTextContent('Conectando con Fluento…');

      await advance(4000);
      expect(await greeting()).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: wakingHeading })).not.toBeInTheDocument();
    });

    it('un 503 dos veces y luego 200 abre la sesión sin pantalla de error', async () => {
      const me = serveMe((call) => (call <= 2 ? unavailable() : HttpResponse.json(registeredMe)));

      await advance(0);
      // En CI (con toda la suite en paralelo) la primera respuesta de MSW puede tardar: se espera
      // hasta 5 s de tiempo real sin mover el reloj falso (así no cuentan los 2,5 s).
      await act(async () => {
        // Date.now() también es falso aquí: se cuentan vueltas (500 × 10 ms reales).
        for (
          let i = 0;
          i < 500 && !screen.queryByRole('heading', { name: wakingHeading });
          i += 1
        ) {
          await new Promise((resolve) => realSetTimeout(resolve, 10));
        }
      });
      // Tras el primer fallo ya se explica, sin esperar los 2,5 s.
      expect(screen.getByRole('heading', { name: wakingHeading })).toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent('lo intentamos de nuevo');

      await advance(3000);
      expect(me.calls()).toBe(2);
      expect(screen.queryByRole('heading', { name: errorHeading })).not.toBeInTheDocument();

      await advance(4000);
      expect(await greeting()).toBeInTheDocument();
      expect(me.calls()).toBe(3);
      expect(screen.queryByRole('heading', { name: errorHeading })).not.toBeInTheDocument();
    });

    it('si sigue con 503 pasado el límite, ofrece "Reintentar"', async () => {
      const me = serveMe(() => unavailable());

      await advance(60_000);
      expect(screen.getByRole('heading', { name: wakingHeading })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();

      await advance(WAKE_BUDGET_MS - 60_000 + 5000);
      expect(screen.getByRole('heading', { name: errorHeading })).toHaveFocus();
      expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: wakingHeading })).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: '¿Cómo te llamas?' })).not.toBeInTheDocument();

      // Sin más reintentos automáticos: espera al usuario.
      const calls = me.calls();
      await advance(30_000);
      expect(me.calls()).toBe(calls);
    }, 20_000);

    it('con un error de red reintenta y, al agotar el tiempo, "Reintentar" vuelve a pedir la sesión', async () => {
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      let fail = true;
      serveMe(() => (fail ? HttpResponse.error() : HttpResponse.json(registeredMe)));

      await advance(0);
      expect(screen.getByRole('heading', { name: wakingHeading })).toBeInTheDocument();
      await advance(WAKE_BUDGET_MS + 5000);
      expect(screen.getByRole('heading', { name: errorHeading })).toBeInTheDocument();

      fail = false;
      await user.click(screen.getByRole('button', { name: 'Reintentar' }));
      expect(await greeting()).toBeInTheDocument();
    }, 20_000);

    it('un 401 va directo a la Bienvenida, sin pantalla de espera ni reintentos', async () => {
      const me = serveMe(() => unauthenticatedResponse());
      server.use(
        http.get(apiUrl('/auth/default-user'), () =>
          HttpResponse.json({ available: false, name: null }),
        ),
      );

      await advance(0);
      expect(screen.getByRole('heading', { name: '¿Cómo te llamas?' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: wakingHeading })).not.toBeInTheDocument();

      await advance(10_000);
      expect(me.calls()).toBe(1);
      expect(screen.queryByRole('heading', { name: wakingHeading })).not.toBeInTheDocument();
    });
  });

  it('valida el nombre en línea sin llamar a la API', async () => {
    const user = userEvent.setup();
    const api = createAuthApi({ me: null });
    renderApp(api);

    await user.type(await screen.findByLabelText('Tu nombre'), ' a ');
    await user.click(screen.getByRole('button', { name: 'Empezar' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Escribe un nombre de 2 a 30 letras.');
    expect(screen.getByLabelText('Tu nombre')).toHaveAttribute('aria-invalid', 'true');
    expect(api.requests).toHaveLength(0);
  });

  it('crear el invitado muestra el código una vez y, tras "Listo", sigue con la elección de nivel', async () => {
    const user = userEvent.setup();
    const api = createAuthApi({ me: null, recoveryCode: 'luna-tigre-47' });
    const profile = createProfileApi({ name: 'Ana', levelChosen: false });
    server.use(...profile.handlers);
    const { router } = renderApp(api, '/grammar');

    await user.type(await screen.findByLabelText('Tu nombre'), '  Ana  ');
    await user.click(screen.getByRole('button', { name: 'Empezar' }));

    expect(
      await screen.findByRole('heading', { name: 'Tu código de recuperación' }),
    ).toBeInTheDocument();
    expect(api.requests).toEqual([{ method: 'POST', path: '/auth/guest', body: { name: 'Ana' } }]);
    expect(screen.getByText('luna-tigre-47')).toBeInTheDocument();
    expect(screen.getByText(/No lo volveremos a mostrar/)).toBeInTheDocument();
    // El armazón espera a que confirme que guardó el código.
    expect(screen.queryByRole('navigation', { name: 'Principal' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Listo, guardé mi código' }));

    expect(router.state.location.pathname).toBe('/');
    expect(await greeting('Ana')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: '¿Cuál es tu nivel de inglés?' }),
    ).toBeInTheDocument();
  });

  it('"Copiar" copia el código y cambia a "Copiado ✓"', async () => {
    const user = userEvent.setup();
    renderApp(createAuthApi({ me: null, recoveryCode: 'sol-gato-08' }));

    await user.type(await screen.findByLabelText('Tu nombre'), 'Ana');
    await user.click(screen.getByRole('button', { name: 'Empezar' }));
    const writeText = jest.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await user.click(await screen.findByRole('button', { name: 'Copiar' }));

    expect(writeText).toHaveBeenCalledWith('sol-gato-08');
    expect(screen.getByRole('button', { name: 'Copiado ✓' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Código copiado');
  });

  it('un 429 al crear el invitado muestra el aviso de intentos', async () => {
    const user = userEvent.setup();
    renderApp(createAuthApi({ me: null }));
    server.use(
      http.post(apiUrl('/auth/guest'), () =>
        HttpResponse.json(
          { statusCode: 429, code: 'TOO_MANY_ATTEMPTS', message: 'Too many' },
          { status: 429 },
        ),
      ),
    );

    await user.type(await screen.findByLabelText('Tu nombre'), 'Ana');
    await user.click(screen.getByRole('button', { name: 'Empezar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Demasiados intentos. Espera unos minutos.',
    );
  });

  describe('"Tengo un código"', () => {
    it('con un código válido entra y se queda en la URL original', async () => {
      const user = userEvent.setup();
      const api = createAuthApi({ me: null, validCodes: { 'luna-tigre-47': guestMe } });
      const { router } = renderApp(api, '/status');

      await user.click(await screen.findByRole('button', { name: 'Tengo un código' }));
      const input = screen.getByLabelText('Código de recuperación');
      await user.type(input, ' luna-tigre-47 ');
      await user.click(screen.getByRole('button', { name: 'Entrar' }));

      expect(
        await screen.findByRole('heading', { name: 'Estado del sistema' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/status');
      expect(api.requests).toEqual([
        { method: 'POST', path: '/auth/recover', body: { code: 'luna-tigre-47' } },
      ]);
    });

    it('con un código inválido avisa y sigue en el formulario, sin perder la Bienvenida', async () => {
      const user = userEvent.setup();
      renderApp(createAuthApi({ me: null }));

      await user.click(await screen.findByRole('button', { name: 'Tengo un código' }));
      await user.type(screen.getByLabelText('Código de recuperación'), 'nada-nada-00');
      await user.click(screen.getByRole('button', { name: 'Entrar' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(/código/);
      expect(screen.getByRole('heading', { name: 'Vuelve con tu código' })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: '← Volver' }));
      expect(await welcomeHeading()).toBeInTheDocument();
    });
  });

  it('"Continuar como {name}" abre la sesión del usuario fijo', async () => {
    const user = userEvent.setup();
    const api = createAuthApi({ me: null, defaultUser: { available: true, name: 'Estudiante' } });
    renderApp(api);

    await user.click(await screen.findByRole('button', { name: 'Continuar como Estudiante' }));

    expect(await greeting()).toBeInTheDocument();
    expect(api.requests.map((r) => r.path)).toEqual(['/auth/default-user/claim']);
  });

  it('un 401 a mitad de la sesión vacía la caché y vuelve a la Bienvenida', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(apiUrl('/auth/default-user'), () =>
        HttpResponse.json({ available: false, name: null }),
      ),
    );
    const { queryClient } = renderWithProviders(null, { routes });

    expect(await greeting()).toBeInTheDocument();
    server.use(http.get(apiUrl('/words'), () => unauthenticatedResponse()));
    await user.click(
      within(screen.getByRole('navigation', { name: 'Principal' })).getByRole('link', {
        name: 'Mi vocabulario',
      }),
    );

    expect(await welcomeHeading()).toBeInTheDocument();
    expect(queryClient.getQueryData(meQueryKey)).toBeNull();
    expect(queryClient.getQueryData(dashboardQueryKey)).toBeUndefined();
  });
});

describe('LogoutButton', () => {
  const logoutRoutes = [
    {
      path: '/',
      element: (
        <AuthGate>
          <p>Dentro de la app</p>
          <LogoutButton />
        </AuthGate>
      ),
    },
  ];

  function renderLogout(me: typeof guestMe) {
    const api = createAuthApi({ me });
    server.use(...api.handlers);
    const rendered = renderWithProviders(null, { routes: logoutRoutes, me });
    // Datos del usuario en caché, para comprobar que se borran al salir.
    rendered.queryClient.setQueryData(dashboardQueryKey, { user: { name: me.name } });
    return { api, ...rendered };
  }

  it('un invitado ve antes el aviso; "Cancelar" no cierra la sesión', async () => {
    const user = userEvent.setup();
    const { api } = renderLogout(guestMe);

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    const dialog = screen.getByRole('dialog', { name: '¿Cerrar sesión?' });
    expect(dialog).toHaveTextContent(/Sin cuenta, necesitarás tu código.*para volver\. ¿Salir\?/);
    expect(within(dialog).getByRole('link', { name: 'Crear cuenta' })).toHaveAttribute(
      'href',
      '/account/create',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Dentro de la app')).toBeInTheDocument();
    expect(api.requests).toHaveLength(0);
  });

  it('un invitado que confirma "Salir" cierra la sesión, vacía la caché y ve la Bienvenida', async () => {
    const user = userEvent.setup();
    const { api, queryClient } = renderLogout(guestMe);

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await user.click(screen.getByRole('button', { name: 'Salir' }));

    expect(await welcomeHeading()).toBeInTheDocument();
    expect(api.requests.map((r) => r.path)).toEqual(['/auth/logout']);
    expect(queryClient.getQueryData(meQueryKey)).toBeNull();
    expect(queryClient.getQueryData(dashboardQueryKey)).toBeUndefined();
  });

  it('un registrado cierra la sesión sin aviso y se vacía la caché', async () => {
    const user = userEvent.setup();
    const { api, queryClient } = renderLogout(registeredMe);

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    expect(await welcomeHeading()).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.requests.map((r) => r.path)).toEqual(['/auth/logout']);
    await waitFor(() => expect(queryClient.getQueryData(dashboardQueryKey)).toBeUndefined());
    expect(
      queryClient
        .getQueryCache()
        .getAll()
        .map((q) => q.queryKey[0]),
    ).not.toContain('dashboard');
  });

  it('un 401 al cerrar sesión cuenta como cierre: vuelve a la Bienvenida', async () => {
    const user = userEvent.setup();
    renderLogout(registeredMe);
    server.use(http.post(apiUrl('/auth/logout'), () => unauthenticatedResponse()));

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    expect(await welcomeHeading()).toBeInTheDocument();
  });
});
