import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { routes } from '@/app/routes';
import { createProfileApi } from '@/test/fixtures/profile';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { freezeToday } from '@/test/today';

const renderAt = (route = '/') => renderWithProviders(null, { route, routes });
const greeting = () => screen.findByRole('heading', { name: '¡Hola, Estudiante!' });
const welcome = () => screen.queryByRole('region', { name: '¿Cuál es tu nivel de inglés?' });
const todayCard = () => screen.getByRole('heading', { name: 'Hoy' }).closest('div')!.parentElement!;
const levelBadge = () => screen.getByText('Tu nivel de inglés');

beforeEach(() => freezeToday());
afterEach(() => jest.useRealTimers());

describe('elegir nivel la primera vez', () => {
  it('muestra la bienvenida con los cuatro niveles y no deja estudiar hasta elegir', async () => {
    server.use(...createProfileApi({ levelChosen: false }).handlers);
    renderAt();

    await greeting();
    const card = welcome()!;
    expect(card).toBeInTheDocument();
    const radios = within(card).getAllByRole('radio');
    expect(radios.map((radio) => radio.getAttribute('value'))).toEqual(['A1', 'A2', 'B1', 'B2']);
    expect(
      within(card).getByRole('radio', { name: 'A1 · Principiante' }),
    ).toHaveAccessibleDescription('Estoy empezando: conozco pocas palabras.');
    expect(within(card).getByRole('radio', { name: 'B2 · Intermedio alto' })).toBeInTheDocument();
    expect(
      within(card).getByText(
        'Te mostraremos primero palabras de tu nivel. Cuando las domines, pasarás al siguiente.',
      ),
    ).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Elige tu nivel' })).toBeDisabled();

    // "Hoy" no deja estudiar; la insignia del nivel espera a la elección.
    const today = todayCard();
    expect(within(today).getByText('Primero elige tu nivel')).toBeInTheDocument();
    expect(within(today).getByRole('link', { name: 'Elegir nivel' })).toHaveAttribute(
      'href',
      '#elige-tu-nivel',
    );
    expect(within(today).queryByRole('button', { name: 'Estudiar ahora' })).not.toBeInTheDocument();
    expect(screen.queryByText('Tu nivel de inglés')).not.toBeInTheDocument();
  });

  it('con una sesión a medias tampoco deja continuar hasta elegir', async () => {
    server.use(
      ...createProfileApi({ levelChosen: false }, { today: { openSessionId: 'abc' } }).handlers,
    );
    renderAt();

    await greeting();
    expect(within(todayCard()).queryByRole('link', { name: 'Continuar' })).not.toBeInTheDocument();
    expect(within(todayCard()).getByText('Primero elige tu nivel')).toBeInTheDocument();
  });

  it('elegir A1 envía el PATCH, oculta la bienvenida y deja estudiar', async () => {
    const api = createProfileApi({ levelChosen: false });
    server.use(...api.handlers);
    const user = userEvent.setup();
    const { queryClient } = renderAt();
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await greeting();
    await user.click(within(welcome()!).getByRole('radio', { name: 'A1 · Principiante' }));
    await user.click(screen.getByRole('button', { name: 'Empezar con A1' }));

    await waitFor(() => expect(welcome()).not.toBeInTheDocument());
    expect(api.requests).toEqual([{ cefrLevel: 'A1' }]);
    expect(levelBadge()).toHaveTextContent('A1');
    expect(within(todayCard()).getByRole('button', { name: 'Estudiar ahora' })).toBeInTheDocument();
    expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      ['dashboard'],
      ['topics'],
      ['words'],
    ]);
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
    await user.click(within(welcome()!).getByRole('radio', { name: 'B1 · Intermedio' }));
    await user.click(screen.getByRole('button', { name: 'Empezar con B1' }));

    expect(await within(welcome()!).findByRole('alert')).toHaveTextContent(
      'Ocurrió un error inesperado.',
    );
    expect(within(todayCard()).getByText('Primero elige tu nivel')).toBeInTheDocument();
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
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Cambia tu nivel' });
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

  it('guarda el nuevo nivel, cierra el diálogo y actualiza la insignia', async () => {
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

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.requests).toEqual([{ cefrLevel: 'A2' }]);
    expect(levelBadge()).toHaveTextContent('A2');
    expect(screen.getByRole('status')).toHaveTextContent('¡Listo! Ahora estudias en A2.');
    expect(trigger).toHaveFocus();
  });
});

describe('/study sin nivel elegido', () => {
  const startButton = () => screen.queryByRole('button', { name: 'Empezar sesión' });

  it('pide el nivel en lugar del botón de empezar', async () => {
    server.use(...createProfileApi({ levelChosen: false }).handlers);
    renderAt('/study');

    expect(
      await screen.findByRole('heading', { name: '¿Cuál es tu nivel de inglés?' }),
    ).toBeInTheDocument();
    expect(startButton()).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Elige un tema' })).not.toBeInTheDocument();
  });

  it('al elegir el nivel aparece el lanzador', async () => {
    const api = createProfileApi({ levelChosen: false });
    server.use(...api.handlers);
    const user = userEvent.setup();
    renderAt('/study');

    await user.click(await screen.findByRole('radio', { name: 'B2 · Intermedio alto' }));
    await user.click(screen.getByRole('button', { name: 'Empezar con B2' }));

    expect(await screen.findByRole('button', { name: 'Empezar sesión' })).toBeInTheDocument();
    expect(welcome()).not.toBeInTheDocument();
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
