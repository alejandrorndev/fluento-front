import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { routes } from '@/app/routes';
import type { MeDto } from '@/features/profile/api';
import { registeredMe } from '@/test/fixtures/auth';
import { createProfileApi } from '@/test/fixtures/profile';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { freezeToday } from '@/test/today';

const renderAt = (route = '/') => renderWithProviders(null, { route, routes });
const greeting = () => screen.findByRole('heading', { name: '¡Hola, Estudiante!' });
const welcome = () => screen.queryByRole('region', { name: '¿Cuál es tu nivel de inglés?' });
/** Celda principal del Inicio (🔥 racha, metas y el botón principal). */
const todayCard = () =>
  screen.getByRole('region', { name: /^\d+ días? de racha$|^Empieza tu racha$/ });
const levelBadge = () => screen.getByText('Tu nivel de inglés');
const openPicker = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Elegir mi nivel' }));

beforeEach(() => {
  freezeToday();
  sessionStorage.clear();
});
afterEach(() => jest.useRealTimers());

describe('elegir nivel la primera vez', () => {
  it('muestra la bienvenida con los tres caminos y, sin bloquear, deja estudiar con su nivel actual', async () => {
    server.use(...createProfileApi({ levelChosen: false }).handlers);
    const user = userEvent.setup();
    renderAt();

    await greeting();
    const card = welcome()!;
    expect(card).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Empezar desde cero (A1)' })).toBeEnabled();
    expect(within(card).getByRole('link', { name: 'Hacer el examen (≈10 min)' })).toHaveAttribute(
      'href',
      '/placement',
    );
    const choose = within(card).getByRole('button', { name: 'Elegir mi nivel' });
    expect(choose).toHaveAttribute('aria-expanded', 'false');
    expect(within(card).queryByRole('radio')).not.toBeInTheDocument();

    await user.click(choose);
    expect(choose).toHaveAttribute('aria-expanded', 'true');
    const radios = within(card).getAllByRole('radio');
    expect(radios.map((radio) => radio.getAttribute('value'))).toEqual(['A1', 'A2', 'B1', 'B2']);
    expect(
      within(card).getByRole('radio', { name: 'A1 · Principiante' }),
    ).toHaveAccessibleDescription(
      'Puedo presentarme y entender frases muy básicas si me hablan despacio.',
    );
    expect(within(card).getByRole('radio', { name: 'B2 · Intermedio alto' })).toBeInTheDocument();
    expect(
      within(card).getByText(
        'Te mostraremos primero palabras de tu nivel. Cuando las domines, pasarás al siguiente.',
      ),
    ).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Elige tu nivel' })).toBeDisabled();

    // "Hoy" avisa y enlaza a la bienvenida, pero no bloquea: se estudia con el nivel actual. La
    // insignia del nivel espera a la elección.
    const today = todayCard();
    expect(within(today).getByText('Aún no elegiste tu nivel de inglés')).toBeInTheDocument();
    expect(within(today).getByText(/Mientras tanto estudias en B1\./)).toBeInTheDocument();
    expect(within(today).getByRole('link', { name: 'Elegir nivel' })).toHaveAttribute(
      'href',
      '#elige-tu-nivel',
    );
    expect(within(today).getByRole('button', { name: 'Mantener mi racha' })).toBeEnabled();
    expect(screen.queryByText('Tu nivel de inglés')).not.toBeInTheDocument();
  });

  it('con una sesión a medias deja continuarla aunque no haya elegido nivel', async () => {
    server.use(
      ...createProfileApi({ levelChosen: false }, { today: { openSessionId: 'abc' } }).handlers,
    );
    renderAt();

    await greeting();
    expect(within(todayCard()).getByRole('link', { name: 'Mantener mi racha' })).toHaveAttribute(
      'href',
      '/study/abc',
    );
    expect(within(todayCard()).getByText('Aún no elegiste tu nivel de inglés')).toBeInTheDocument();
  });

  it('elegir A1 envía el PATCH, oculta la bienvenida y deja estudiar', async () => {
    const api = createProfileApi({ levelChosen: false });
    server.use(...api.handlers);
    const user = userEvent.setup();
    const { queryClient } = renderAt();
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await greeting();
    await user.click(within(welcome()!).getByRole('button', { name: 'Empezar desde cero (A1)' }));

    await waitFor(() => expect(welcome()).not.toBeInTheDocument());
    expect(api.requests).toEqual([{ cefrLevel: 'A1' }]);
    expect(
      within(todayCard()).queryByText('Aún no elegiste tu nivel de inglés'),
    ).not.toBeInTheDocument();
    expect(levelBadge()).toHaveTextContent('A1');
    expect(
      within(todayCard()).getByRole('button', { name: 'Mantener mi racha' }),
    ).toBeInTheDocument();
    expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      ['dashboard'],
      ['dialogues'],
      ['dialogue'],
      ['stories'],
      ['story'],
      ['grammar-lessons'],
      ['grammar-lesson'],
      ['survival'],
      ['topics'],
      ['words'],
    ]);
    // La sesión (`me`) queda con el nivel y su origen sin volver a pedirla.
    expect(queryClient.getQueryData(['me'])).toMatchObject({
      cefrLevel: 'A1',
      levelChosen: true,
      levelSource: 'manual',
    });
  });

  it('si falla el guardado, lo avisa y la bienvenida sigue', async () => {
    // El primer handler que coincide gana: el fallo va delante del `PATCH` que funciona.
    server.use(
      http.patch(apiUrl('/me'), () =>
        HttpResponse.json(
          { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado.' },
          { status: 500 },
        ),
      ),
      ...createProfileApi({ levelChosen: false }).handlers,
    );
    const user = userEvent.setup();
    renderAt();

    await greeting();
    await openPicker(user);
    await user.click(within(welcome()!).getByRole('radio', { name: 'B1 · Intermedio' }));
    await user.click(screen.getByRole('button', { name: 'Empezar con B1' }));

    expect(await within(welcome()!).findByRole('alert')).toHaveTextContent(
      'Ocurrió un error inesperado.',
    );
    expect(within(todayCard()).getByText('Aún no elegiste tu nivel de inglés')).toBeInTheDocument();
  });
});

describe('usuarios que conservan su nivel por su progreso', () => {
  const keptMe: MeDto = {
    ...registeredMe,
    cefrLevel: 'B1',
    levelChosen: false,
    levelSource: 'default',
    levelChosenAt: null,
  };

  it('ofrece hacer el examen o seguir en su nivel', async () => {
    server.use(...createProfileApi({ cefrLevel: 'B1', levelChosen: false }).handlers);
    renderWithProviders(null, { route: '/', routes, me: keptMe });

    await greeting();
    const card = welcome()!;
    expect(card).toHaveTextContent(
      'Tu nivel de inglés actual es B1 por las palabras que ya estudiaste: ¿hacer el examen o seguir en B1?',
    );
    expect(within(card).getByRole('link', { name: 'Hacer el examen (≈10 min)' })).toHaveAttribute(
      'href',
      '/placement',
    );
    expect(within(card).getByRole('button', { name: 'Elegir otro nivel' })).toBeInTheDocument();
    expect(
      within(card).queryByRole('button', { name: 'Empezar desde cero (A1)' }),
    ).not.toBeInTheDocument();
  });

  it('"Seguir en B1" confirma su nivel', async () => {
    const api = createProfileApi({ cefrLevel: 'B1', levelChosen: false });
    server.use(...api.handlers);
    const user = userEvent.setup();
    renderWithProviders(null, { route: '/', routes, me: keptMe });

    await greeting();
    await user.click(within(welcome()!).getByRole('button', { name: 'Seguir en B1' }));

    await waitFor(() => expect(welcome()).not.toBeInTheDocument());
    expect(api.requests).toEqual([{ cefrLevel: 'B1' }]);
  });

  it('con el nivel ya elegido por el examen no se considera conservado', async () => {
    server.use(...createProfileApi({ cefrLevel: 'B1', levelChosen: false }).handlers);
    const placed: MeDto = { ...keptMe, levelSource: 'placement' };
    renderWithProviders(null, { route: '/', routes, me: placed });

    await greeting();
    expect(
      within(welcome()!).getByRole('button', { name: 'Empezar desde cero (A1)' }),
    ).toBeInTheDocument();
  });
});

describe('cambiar el nivel', () => {
  it('"Cambiar" abre un diálogo accesible con el nivel actual marcado; Escape lo cierra', async () => {
    server.use(...createProfileApi({ cefrLevel: 'B1', levelChosen: true }).handlers);
    const user = userEvent.setup();
    renderAt();

    await greeting();
    expect(welcome()).not.toBeInTheDocument();
    const trigger = screen.getByRole('button', { name: 'Cambiar nivel' });
    expect(trigger).toHaveTextContent('Cambiar');
    // Objetivo táctil de al menos 44 × 44 px en el celular.
    expect(trigger).toHaveClass('min-h-11', 'min-w-11');
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Cambia tu nivel de inglés' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveFocus();
    expect(within(dialog).getByRole('radio', { name: 'B1 · Intermedio' })).toBeChecked();
    // Sin cambios no hay nada que guardar.
    expect(within(dialog).getByRole('button', { name: 'Guardar' })).toBeDisabled();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('el botón "Cerrar" también lo cierra y devuelve el foco', async () => {
    server.use(...createProfileApi().handlers);
    const user = userEvent.setup();
    renderAt();

    await greeting();
    const trigger = screen.getByRole('button', { name: 'Cambiar nivel' });
    await user.click(trigger);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cerrar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('subir guarda sin preguntar, cierra el diálogo y actualiza la insignia', async () => {
    const api = createProfileApi({ cefrLevel: 'A2', levelChosen: true });
    server.use(...api.handlers);
    const user = userEvent.setup();
    renderAt();

    await greeting();
    const trigger = screen.getByRole('button', { name: 'Cambiar nivel' });
    await user.click(trigger);
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'B1 · Intermedio' }));
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.requests).toEqual([{ cefrLevel: 'B1' }]);
    expect(levelBadge()).toHaveTextContent('B1');
  });

  it('bajar pide confirmación (palabras en pausa) y luego guarda', async () => {
    const api = createProfileApi({ cefrLevel: 'B1', levelChosen: true });
    server.use(...api.handlers);
    const user = userEvent.setup();
    renderAt();

    await greeting();
    const trigger = screen.getByRole('button', { name: 'Cambiar nivel' });
    await user.click(trigger);
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'A2 · Básico' }));
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));

    expect(screen.getByRole('dialog', { name: '¿Bajar a A2?' })).toHaveTextContent(
      'Las palabras que empezaste de B2 en adelante quedarán en pausa (las del nivel siguiente siguen en tu repaso). No se pierden: vuelven al subir de nivel.',
    );
    expect(api.requests).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Sí, bajar a A2' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.requests).toEqual([{ cefrLevel: 'A2' }]);
    expect(levelBadge()).toHaveTextContent('A2');
    expect(screen.getByRole('status')).toHaveTextContent('¡Listo! Ahora estudias en A2.');
    expect(trigger).toHaveFocus();
  });
});

describe('/study sin nivel elegido', () => {
  const startButton = () => screen.queryByRole('button', { name: 'Empezar sesión' });

  const noLevel = { ...registeredMe, levelChosen: false };
  const gate = () => screen.queryByRole('dialog', { name: '¿Cuál es tu nivel de inglés?' });

  it('abre la bienvenida en un diálogo sin bloquear el botón de empezar', async () => {
    server.use(...createProfileApi({ levelChosen: false }).handlers);
    const user = userEvent.setup();
    renderWithProviders(null, { route: '/study', routes, me: noLevel });

    expect(
      await screen.findByRole('dialog', { name: '¿Cuál es tu nivel de inglés?' }),
    ).toBeVisible();
    // Debajo del diálogo, Estudiar sigue lista para empezar en el nivel actual.
    expect(
      await screen.findByRole('button', { name: 'Empezar sesión', hidden: true }),
    ).toBeInTheDocument();
    expect(welcome()).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(gate()).not.toBeInTheDocument();
    expect(startButton()).toBeEnabled();
  });

  it('elegir el nivel en el diálogo lo guarda y deja el lanzador', async () => {
    const api = createProfileApi({ levelChosen: false });
    server.use(...api.handlers);
    const user = userEvent.setup();
    renderWithProviders(null, { route: '/study', routes, me: noLevel });

    const dialog = await screen.findByRole('dialog', { name: '¿Cuál es tu nivel de inglés?' });
    await user.click(within(dialog).getByRole('button', { name: 'Elegir mi nivel' }));
    await user.click(within(dialog).getByRole('radio', { name: 'B2 · Intermedio alto' }));
    await user.click(within(dialog).getByRole('button', { name: 'Empezar con B2' }));

    await waitFor(() => expect(gate()).not.toBeInTheDocument());
    expect(await screen.findByRole('button', { name: 'Empezar sesión' })).toBeInTheDocument();
    expect(api.requests).toEqual([{ cefrLevel: 'B2' }]);
  });

  it('con el nivel elegido muestra el lanzador', async () => {
    server.use(...createProfileApi({ levelChosen: true }).handlers);
    renderAt('/study');

    expect(await screen.findByRole('button', { name: 'Empezar sesión' })).toBeInTheDocument();
    expect(welcome()).not.toBeInTheDocument();
  });

  it('si el panel no carga, deja estudiar igual', async () => {
    server.use(
      http.get(apiUrl('/dashboard'), () =>
        HttpResponse.json(
          { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado.' },
          { status: 500 },
        ),
      ),
    );
    renderAt('/study');

    expect(await screen.findByRole('button', { name: 'Empezar sesión' })).toBeInTheDocument();
  });
});
