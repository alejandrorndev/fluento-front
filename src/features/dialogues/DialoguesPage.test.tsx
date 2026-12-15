import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { routes } from '@/app/routes';
import { createDialoguesApi, midRun, RUN_ID } from '@/test/fixtures/dialogues';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';

const dialoguesUrl = apiUrl('/dialogues');
const renderList = () => renderWithProviders(null, { route: '/dialogues', routes });

function setupApi(options: Parameters<typeof createDialoguesApi>[0] = {}) {
  const api = createDialoguesApi(options);
  server.use(...api.handlers);
  return api;
}

const categoryGroup = () => screen.getByRole('group', { name: 'Categoría' });

describe('lista de diálogos', () => {
  it('agrupa las tarjetas por nivel, en orden, con el progreso total', async () => {
    setupApi();
    renderList();

    expect(screen.getByRole('heading', { name: 'Diálogos', level: 1 })).toBeInTheDocument();
    await screen.findByRole('group', { name: 'Categoría' });
    const levels = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(levels).toEqual([
      'Nivel A1Básico',
      'Nivel A2Elemental',
      'Nivel B1Intermedio',
      'Nivel B2Intermedio alto',
    ]);
    expect(screen.getByText('2 de 12 completados')).toBeInTheDocument();

    const a1 = screen.getByRole('region', { name: 'Nivel A1 Básico' });
    expect(within(a1).getAllByRole('link')).toHaveLength(3);
    const b1 = screen.getByRole('region', { name: 'Nivel B1 Intermedio' });
    expect(within(b1).getAllByRole('link')).toHaveLength(4);
  });

  it('cada tarjeta tiene un nombre accesible con título, nivel, categoría, recomendado y estrellas', async () => {
    setupApi();
    renderList();

    const played = await screen.findByRole('link', {
      name: 'Pide un café, A1, Vida diaria, 3 de 3 estrellas',
    });
    expect(played).toHaveAttribute('href', '/dialogues/coffee-order');
    expect(within(played).getByRole('img', { name: 'Mejor resultado: 3 de 3 estrellas' })).toBe(
      within(played).getByRole('img'),
    );
    expect(played).toHaveTextContent('Completado 1 vez');
    expect(played).not.toHaveTextContent('Recomendado');

    const recommended = screen.getByRole('link', {
      name: 'Entrevista: preséntate, B1, Trabajo, recomendado, nuevo',
    });
    expect(recommended).toHaveAttribute('href', '/dialogues/job-interview-intro');
    expect(recommended).toHaveTextContent('Recomendado');
    expect(recommended).toHaveTextContent('Nuevo');
    expect(within(recommended).queryByRole('img')).not.toBeInTheDocument();
  });

  it('filtra por categoría con chips; los niveles sin diálogos de esa categoría desaparecen', async () => {
    const user = userEvent.setup();
    setupApi();
    renderList();

    await screen.findByRole('group', { name: 'Categoría' });
    const all = within(categoryGroup()).getByRole('button', { name: /Todos/ });
    const work = within(categoryGroup()).getByRole('button', { name: /Trabajo/ });
    expect(all).toHaveAttribute('aria-pressed', 'true');

    await user.click(work);

    expect(work).toHaveAttribute('aria-pressed', 'true');
    expect(all).toHaveAttribute('aria-pressed', 'false');
    const links = screen.getAllByRole('link', { name: /, (A1|A2|B1|B2), / });
    expect(links).toHaveLength(6);
    for (const link of links) expect(link.getAttribute('aria-label')).toContain(', Trabajo,');
    expect(screen.queryByRole('link', { name: /Pide un café/ })).not.toBeInTheDocument();

    await user.click(within(categoryGroup()).getByRole('button', { name: /Vida diaria/ }));

    expect(screen.getByRole('link', { name: /Pide un café/ })).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Nivel B2 Intermedio alto' }),
    ).not.toBeInTheDocument();
  });

  it('al abrir una tarjeta lleva a la conversación', async () => {
    const user = userEvent.setup();
    setupApi();
    const { router } = renderList();

    await user.click(await screen.findByRole('link', { name: /^Cita con el médico,/ }));

    expect(router.state.location.pathname).toBe('/dialogues/doctor-appointment');
  });

  it('una partida en curso tiene "Continuar", que lleva directo a ella', async () => {
    const user = userEvent.setup();
    setupApi({ runs: [midRun] });
    const { router } = renderList();

    const card = await screen.findByRole('link', {
      name: 'Entrevista: preséntate, B1, Trabajo, recomendado, nuevo, partida en curso',
    });
    expect(card).toHaveAttribute('href', '/dialogues/job-interview-intro');
    // Solo esa tarjeta tiene "Continuar", fuera del enlace de la tarjeta.
    const continueLinks = screen.getAllByRole('link', { name: /^Continuar/ });
    expect(continueLinks).toHaveLength(1);
    const [resume] = continueLinks;
    expect(resume).toHaveAccessibleName('Continuar: Entrevista: preséntate');
    expect(resume).toHaveAttribute('href', `/dialogues/job-interview-intro?run=${RUN_ID}`);
    expect(card).not.toContainElement(resume);

    await user.click(resume);

    expect(router.state.location.pathname).toBe('/dialogues/job-interview-intro');
    expect(router.state.location.search).toBe(`?run=${RUN_ID}`);
    expect(await screen.findByRole('group', { name: 'Elige tu respuesta' })).toBeInTheDocument();
  });

  it('sin partidas en curso no hay "Continuar"', async () => {
    setupApi();
    renderList();

    await screen.findByRole('link', { name: /^Pide un café,/ });
    expect(screen.queryByRole('link', { name: /^Continuar/ })).not.toBeInTheDocument();
  });

  it('muestra el esqueleto mientras carga', async () => {
    server.use(
      http.get(dialoguesUrl, async () => {
        await delay('infinite');
        return HttpResponse.json([]);
      }),
    );
    renderList();

    expect(await screen.findByText('Cargando los diálogos…')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Categoría' })).not.toBeInTheDocument();
  });

  it('sin diálogos muestra el estado vacío, sin filtro', async () => {
    server.use(http.get(dialoguesUrl, () => HttpResponse.json([])));
    renderList();

    expect(await screen.findByText('Aún no hay diálogos.')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Categoría' })).not.toBeInTheDocument();
    expect(screen.queryByText(/completados/)).not.toBeInTheDocument();
  });

  it('muestra el error y, al reintentar, carga la lista', async () => {
    const user = userEvent.setup();
    setupApi();
    server.use(
      http.get(
        dialoguesUrl,
        () =>
          HttpResponse.json(
            { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Algo salió mal.' },
            { status: 500 },
          ),
        { once: true },
      ),
    );
    renderList();

    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal.');

    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('link', { name: /^Pide un café,/ })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
