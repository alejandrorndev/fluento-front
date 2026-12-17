import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { routes } from '@/app/routes';
import { createStoriesApi, midStoryRun, STORY_RUN_ID } from '@/test/fixtures/stories';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';

const storiesUrl = apiUrl('/stories');
const renderList = () => renderWithProviders(null, { route: '/stories', routes });

function setupApi(options?: Parameters<typeof createStoriesApi>[0]) {
  const api = createStoriesApi(options);
  server.use(...api.handlers);
  return api;
}

describe('lista de historias', () => {
  it('agrupa las tarjetas por nivel, en orden, con los finales descubiertos en total', async () => {
    setupApi();
    renderList();

    expect(screen.getByRole('heading', { name: 'Historias', level: 1 })).toBeInTheDocument();
    await screen.findByRole('region', { name: 'Nivel A1 Básico' });
    const levels = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(levels).toEqual(['Nivel A1Básico', 'Nivel A2Elemental', 'Nivel B1Intermedio']);
    expect(screen.getByText('1 de 18 finales descubiertos')).toBeInTheDocument();

    const a2 = screen.getByRole('region', { name: 'Nivel A2 Elemental' });
    expect(
      within(a2)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/stories/the-lost-laptop', '/stories/the-mountain-trip']);
  });

  it('cada nivel es una lista en rejilla: 1 columna en celular, 2 en tablet y 3 en escritorio', async () => {
    setupApi();
    renderList();

    const a2 = await screen.findByRole('region', { name: 'Nivel A2 Elemental' });
    const list = within(a2).getByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    // Las columnas dependen del ancho del contenido (contenedor `historias`), no de la ventana.
    expect(list.closest('.\\@container\\/historias')).not.toBeNull();
    expect(list).toHaveClass('grid', '@xl/historias:grid-cols-2', '@4xl/historias:grid-cols-3');
  });

  it('cada tarjeta tiene portada, resumen, nivel, recomendada y finales, con un nombre accesible', async () => {
    setupApi();
    renderList();

    const laptop = await screen.findByRole('link', {
      name: 'El portátil perdido, A2, recomendada, 1 de 3 finales',
    });
    expect(laptop).toHaveAttribute('href', '/stories/the-lost-laptop');
    expect(laptop).toHaveTextContent('💻');
    expect(laptop).toHaveTextContent('Resumen de El portátil perdido.');
    expect(laptop).toHaveTextContent('Recomendada');
    expect(laptop).toHaveTextContent('Finales 1/3');
    expect(laptop).not.toHaveTextContent('Nueva');

    const cake = screen.getByRole('link', { name: 'El pastel de cumpleaños, A1, 0 de 3 finales' });
    expect(cake).not.toHaveTextContent('Recomendada');
    expect(cake).toHaveTextContent('Finales 0/3');
    expect(cake).toHaveTextContent('Nueva');
  });

  it('celebra las historias con todos los finales descubiertos', async () => {
    setupApi({ found: { 'a-flat-in-dublin': ['happy', 'plan-b', 'late'] } });
    renderList();

    const dublin = await screen.findByRole('link', {
      name: 'Un piso en Dublín, B1, reto, 3 de 3 finales, todos descubiertos',
    });
    expect(dublin).toHaveTextContent('Finales 3/3');
    expect(dublin).toHaveTextContent('¡Todos!');
    expect(screen.getAllByText('¡Todos!')).toHaveLength(1);
    expect(screen.getByText('3 de 18 finales descubiertos')).toBeInTheDocument();
  });

  it('una lectura en curso tiene "Continuar", que lleva directo a ella', async () => {
    const user = userEvent.setup();
    setupApi({ runs: [midStoryRun] });
    const { router } = renderList();

    const card = await screen.findByRole('link', {
      name: 'El portátil perdido, A2, recomendada, 1 de 3 finales, lectura en curso',
    });
    expect(card).toHaveAttribute('href', '/stories/the-lost-laptop');
    const continueLinks = screen.getAllByRole('link', { name: /^Continuar/ });
    expect(continueLinks).toHaveLength(1);
    const [resume] = continueLinks;
    expect(resume).toHaveAccessibleName('Continuar: El portátil perdido');
    expect(resume).toHaveAttribute('href', `/stories/the-lost-laptop?run=${STORY_RUN_ID}`);
    expect(card).not.toContainElement(resume);

    await user.click(resume);

    expect(router.state.location.search).toBe(`?run=${STORY_RUN_ID}`);
    expect(await screen.findByRole('heading', { name: 'Donde lo dejaste' })).toBeInTheDocument();
  });

  it('sin lecturas en curso no hay "Continuar"', async () => {
    setupApi();
    renderList();

    await screen.findByRole('link', { name: /^El portátil perdido,/ });
    expect(screen.queryByRole('link', { name: /^Continuar/ })).not.toBeInTheDocument();
  });

  it('al abrir una tarjeta lleva a la lectura', async () => {
    const user = userEvent.setup();
    setupApi();
    const { router } = renderList();

    await user.click(await screen.findByRole('link', { name: /^La excursión a la montaña,/ }));

    expect(router.state.location.pathname).toBe('/stories/the-mountain-trip');
  });

  it('muestra el esqueleto mientras carga', async () => {
    server.use(
      http.get(storiesUrl, async () => {
        await delay('infinite');
        return HttpResponse.json([]);
      }),
    );
    renderList();

    expect(await screen.findByText('Cargando las historias…')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /finales/ })).not.toBeInTheDocument();
  });

  it('sin historias muestra el estado vacío, sin el total de finales', async () => {
    server.use(http.get(storiesUrl, () => HttpResponse.json([])));
    renderList();

    expect(await screen.findByText('Aún no hay historias.')).toBeInTheDocument();
    expect(screen.queryByText(/finales descubiertos/)).not.toBeInTheDocument();
  });

  it('muestra el error y, al reintentar, carga la lista', async () => {
    const user = userEvent.setup();
    setupApi();
    server.use(
      http.get(
        storiesUrl,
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

    expect(await screen.findByRole('link', { name: /^El portátil perdido,/ })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('historias: nivel de inglés (fase 7)', () => {
  const lockedRun = { ...midStoryRun, slug: 'a-flat-in-dublin' };

  it('marca el nivel siguiente como reto y las bloqueadas no son enlace', async () => {
    setupApi({ lockedSlugs: ['a-flat-in-dublin'] });
    renderList();

    const challenge = await screen.findByRole('link', {
      name: /^El lanzamiento del viernes, B1, reto/,
    });
    expect(challenge).toHaveTextContent('Reto');

    const locked = screen.getByRole('group', {
      // Contenido B1: se abre (como reto) al llegar a A2, el mismo nivel que manda el 403.
      name: /^Un piso en Dublín, B1, se desbloquea al llegar a A2/,
    });
    expect(locked).toHaveAttribute('aria-disabled', 'true');
    expect(locked).toHaveTextContent('Se desbloquea al llegar a A2');
    expect(screen.queryByRole('link', { name: /Un piso en Dublín/ })).not.toBeInTheDocument();
  });

  it('una lectura en curso de una historia bloqueada sigue teniendo "Continuar"', async () => {
    setupApi({ lockedSlugs: ['a-flat-in-dublin'], runs: [lockedRun] });
    renderList();

    const resume = await screen.findByRole('link', { name: 'Continuar: Un piso en Dublín' });
    expect(resume).toHaveAttribute('href', `/stories/a-flat-in-dublin?run=${STORY_RUN_ID}`);
  });

  it('el detalle de una historia bloqueada muestra el candado con "Ver mi nivel"', async () => {
    setupApi({ lockedSlugs: ['a-flat-in-dublin'] });
    renderWithProviders(null, { route: '/stories/a-flat-in-dublin', routes });

    // El mismo texto que en la lista.
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Se desbloquea al llegar a A2');
    expect(within(alert).getByRole('link', { name: 'Ver mi nivel' })).toHaveAttribute(
      'href',
      '/settings',
    );
    expect(screen.queryByRole('button', { name: /Empezar/ })).not.toBeInTheDocument();
  });

  it('bloqueada con una lectura en curso: deja continuar pero no empezar de nuevo', async () => {
    setupApi({ lockedSlugs: ['a-flat-in-dublin'], runs: [lockedRun] });
    renderWithProviders(null, { route: '/stories/a-flat-in-dublin', routes });

    expect(await screen.findByRole('link', { name: /Continuar/ })).toHaveAttribute(
      'href',
      `/stories/a-flat-in-dublin?run=${STORY_RUN_ID}`,
    );
    expect(screen.queryByRole('button', { name: 'Empezar de nuevo' })).not.toBeInTheDocument();
  });

  it('un 403 CONTENT_LEVEL_LOCKED al empezar muestra el candado', async () => {
    const user = userEvent.setup();
    setupApi({ lockOnStart: true });
    renderWithProviders(null, { route: '/stories/first-day-at-work', routes });

    await user.click(await screen.findByRole('button', { name: 'Empezar a leer' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Se desbloquea al llegar a A1');
    expect(within(alert).getByRole('link', { name: 'Ver mi nivel' })).toBeInTheDocument();
  });
});
