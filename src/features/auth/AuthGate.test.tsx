import { defaultScheduler, hashKey, notifyManager } from '@tanstack/react-query';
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
    const meHash = hashKey(meQueryKey);

    /*
     * El reloj es falso (los 2,5 s, los reintentos de 3–5 s y el límite de 90 s), pero cada
     * petición tiene dos tramos en tiempo real cuya duración depende de la máquina: de `fetch` al
     * handler de MSW, y de la respuesta de MSW a que TanStack Query la procese. Si el reloj se mueve
     * con una petición a medio camino, el reintento siguiente se programa más tarde de lo previsto;
     * y TanStack avisa a React con `setTimeout(0)`, falso aquí (y anidado: vence 1 ms después),
     * así que la pantalla solo se enteraba si el reloj seguía avanzando. En un CI lento eso rompía
     * estas pruebas. Por eso: los avisos de TanStack van por microtareas, el reloj nunca se mueve con
     * una petición en esos tramos, y se espera (en tiempo real, con tope) a condiciones explícitas.
     */
    // Se guardan antes de falsear los temporizadores (`Date` también se falsea).
    const realSetTimeout = globalThis.setTimeout;
    const realNow = Date.now;
    const realSleep = (ms: number) => new Promise((resolve) => realSetTimeout(resolve, ms));

    // Temporizadores falsos, salvo las microtareas que necesitan MSW, las promesas y los avisos.
    beforeEach(() => {
      jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask'] });
      notifyManager.setScheduler((callback) => queueMicrotask(callback));
    });
    afterEach(() => {
      notifyManager.setScheduler(defaultScheduler);
      jest.useRealTimers();
    });

    /**
     * Espera en tiempo real (hasta 10 s, sin mover el reloj falso) a que se cumpla `condition`. La
     * espera va dentro de `act`: lo que la app actualice mientras tanto se pinta al salir.
     */
    async function until(condition: () => boolean, what: string) {
      const deadline = realNow() + 10_000;
      await act(() => jest.advanceTimersByTimeAsync(0));
      while (!condition()) {
        if (realNow() > deadline) throw new Error(`Pasaron 10 s esperando ${what}.`);
        await act(async () => {
          await realSleep(5);
          await jest.advanceTimersByTimeAsync(0);
        });
      }
    }

    type ServedMe = ReturnType<typeof serveMe>;

    /**
     * `GET /me` responde con `respond(n)` en la llamada n (desde 1). Cuenta cada tramo de las
     * peticiones: pedidas (`fetch`), recibidas y contestadas por MSW, y procesadas por la app.
     */
    function serveMe(respond: (call: number) => Response | Promise<Response>) {
      let received = 0;
      let answered = 0;
      let processed = 0;
      server.use(
        http.get(apiUrl('/me'), async () => {
          const response = await respond(++received);
          answered += 1;
          return response;
        }),
      );
      const fetchSpy = jest.spyOn(globalThis, 'fetch');
      const requested = () =>
        fetchSpy.mock.calls.filter(
          ([input]) => input instanceof Request && input.url === apiUrl('/me'),
        ).length;

      const { queryClient } = renderWithProviders(null, { routes, me: 'server' });
      queryClient.getQueryCache().subscribe((event) => {
        if (event.type !== 'updated' || event.query.queryHash !== meHash) return;
        // Cada respuesta acaba en un fallo que se reintentará, un éxito o un error final
        // (`setQueryData` también da un éxito, `manual`, pero no es una respuesta).
        const { action } = event;
        if (
          action.type === 'failed' ||
          action.type === 'error' ||
          (action.type === 'success' && !action.manual)
        ) {
          processed += 1;
        }
      });

      return {
        calls: () => received,
        /**
         * Ninguna petición en un tramo de tiempo real. Sí puede estar esperando un `delay` de MSW,
         * que va con el reloj falso.
         */
        settled: () => requested() > 0 && requested() === received && answered === processed,
      };
    }

    /**
     * Avanza el reloj falso de 500 en 500 ms (los plazos de la app son múltiplos de 500, así cada
     * temporizador vence al final de un paso). Antes de cada paso y al terminar espera a que la app
     * haya procesado las peticiones en curso.
     */
    async function advance(me: ServedMe, ms: number) {
      const step = 500;
      for (let elapsed = 0; elapsed < ms; elapsed += step) {
        await until(me.settled, 'la respuesta de GET /me');
        await act(() => jest.advanceTimersByTimeAsync(Math.min(step, ms - elapsed)));
      }
      await until(me.settled, 'la respuesta de GET /me');
    }

    const unavailable = () =>
      HttpResponse.json(
        { statusCode: 503, code: 'SERVICE_UNAVAILABLE', message: 'Arrancando' },
        { status: 503 },
      );
    const appShell = () => screen.queryByRole('navigation', { name: 'Principal' });

    it('si /me tarda, explica que el servidor despierta y luego entra', async () => {
      const me = serveMe(async () => {
        await delay(6000);
        return HttpResponse.json(registeredMe);
      });

      await advance(me, WAKE_SLOW_AFTER_MS - 100);
      expect(screen.queryByRole('heading', { name: wakingHeading })).not.toBeInTheDocument();

      await advance(me, 200);
      const heading = screen.getByRole('heading', { name: wakingHeading });
      expect(heading).toHaveFocus();
      expect(screen.getByText(/La primera visita del día tarda hasta un minuto/)).toBeVisible();
      expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
      expect(screen.getByRole('status')).toHaveTextContent('Conectando con Fluento…');

      await advance(me, 6000 - WAKE_SLOW_AFTER_MS - 100);
      expect(appShell()).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: wakingHeading })).not.toBeInTheDocument();
      await until(
        () => screen.queryByRole('heading', { name: '¡Hola, Estudiante!' }) !== null,
        'el saludo',
      );
    }, 30_000);

    it('un 503 dos veces y luego 200 abre la sesión sin pantalla de error', async () => {
      const me = serveMe((call) => (call <= 2 ? unavailable() : HttpResponse.json(registeredMe)));

      // Tras el primer fallo ya se explica, sin esperar los 2,5 s.
      await advance(me, 0);
      expect(me.calls()).toBe(1);
      expect(screen.getByRole('heading', { name: wakingHeading })).toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent('lo intentamos de nuevo');

      // Reintentos a los 3 s y luego a los 4 s.
      await advance(me, 2500);
      expect(me.calls()).toBe(1);
      await advance(me, 500);
      expect(me.calls()).toBe(2);
      expect(screen.queryByRole('heading', { name: errorHeading })).not.toBeInTheDocument();

      await advance(me, 4000);
      expect(me.calls()).toBe(3);
      expect(appShell()).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: errorHeading })).not.toBeInTheDocument();
    }, 30_000);

    it('si sigue con 503 pasado el límite, ofrece "Reintentar"', async () => {
      const me = serveMe(() => unavailable());

      await advance(me, 60_000);
      expect(screen.getByRole('heading', { name: wakingHeading })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();

      await advance(me, WAKE_BUDGET_MS - 60_000 + 5000);
      expect(screen.getByRole('heading', { name: errorHeading })).toHaveFocus();
      expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: wakingHeading })).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: '¿Cómo te llamas?' })).not.toBeInTheDocument();

      // Sin más reintentos automáticos: espera al usuario.
      const calls = me.calls();
      await advance(me, 30_000);
      expect(me.calls()).toBe(calls);
    }, 30_000);

    it('con un error de red reintenta y, al agotar el tiempo, "Reintentar" vuelve a pedir la sesión', async () => {
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      let fail = true;
      const me = serveMe(() => (fail ? HttpResponse.error() : HttpResponse.json(registeredMe)));

      await advance(me, 0);
      expect(screen.getByRole('heading', { name: wakingHeading })).toBeInTheDocument();
      await advance(me, WAKE_BUDGET_MS + 5000);
      expect(screen.getByRole('heading', { name: errorHeading })).toBeInTheDocument();

      fail = false;
      const calls = me.calls();
      await user.click(screen.getByRole('button', { name: 'Reintentar' }));
      await advance(me, 0);
      expect(me.calls()).toBe(calls + 1);
      expect(appShell()).toBeInTheDocument();
    }, 30_000);

    it('un 401 va directo a la Bienvenida, sin pantalla de espera ni reintentos', async () => {
      server.use(
        http.get(apiUrl('/auth/default-user'), () =>
          HttpResponse.json({ available: false, name: null }),
        ),
      );
      const me = serveMe(() => unauthenticatedResponse());

      await advance(me, 0);
      expect(screen.getByRole('heading', { name: '¿Cómo te llamas?' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: wakingHeading })).not.toBeInTheDocument();

      await advance(me, 10_000);
      expect(me.calls()).toBe(1);
      expect(screen.queryByRole('heading', { name: wakingHeading })).not.toBeInTheDocument();
    }, 30_000);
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
