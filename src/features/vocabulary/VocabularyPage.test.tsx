import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import {
  createWordsResolver,
  fixtureTopics,
  fixtureWords,
  wordsResolver,
} from '@/test/fixtures/vocabulary';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { freezeToday } from '@/test/today';
import { VocabularyPage } from './VocabularyPage';

const wordsUrl = apiUrl('/words');
const topicsUrl = apiUrl('/topics');
const meetingsId = fixtureTopics.find((topic) => topic.slug === 'meetings')!.id;

const renderPage = (route = '/vocabulary') =>
  renderWithProviders(null, {
    route,
    routes: [{ path: '/vocabulary', element: <VocabularyPage /> }],
  });

/** Registra los parámetros de cada petición a `/words` y responde con los datos de prueba. */
function spyOnWords(resolver = wordsResolver) {
  const requests: Record<string, string>[] = [];
  server.use(
    http.get(wordsUrl, (info) => {
      requests.push(Object.fromEntries(new URL(info.request.url).searchParams));
      return resolver(info);
    }),
  );
  return requests;
}

const serverError = () =>
  HttpResponse.json(
    { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado.' },
    { status: 500 },
  );

const topicGroup = () => screen.getByRole('group', { name: 'Tema' });
const levelGroup = () => screen.getByRole('group', { name: 'Nivel' });
const wordCard = (term: string) => screen.getByRole('article', { name: term });

describe('VocabularyPage', () => {
  it('muestra esqueletos y luego la lista con término, significado, etiquetas y tema', async () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Mi vocabulario' })).toBeInTheDocument();
    expect(screen.getAllByTestId('skeleton')).not.toHaveLength(0);

    expect(await screen.findByRole('article', { name: 'postpone' })).toBeInTheDocument();
    expect(screen.getByText('26 palabras')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(20);

    const card = within(wordCard('postpone'));
    expect(card.getByText('posponer')).toBeInTheDocument();
    expect(card.getByText('Verbo')).toBeInTheDocument();
    expect(card.getByText('B1')).toBeInTheDocument();
    expect(card.getByText('Reuniones')).toBeInTheDocument();
    expect(card.getByText('postpone', { selector: 'mark' })).toBeInTheDocument();

    expect(within(wordCard('agenda')).getByText('Sustantivo')).toBeInTheDocument();
    expect(within(wordCard('briefly')).getByText('Adverbio')).toBeInTheDocument();
  });

  it('muestra los temas agrupados por categoría con sus palabras empezadas sobre el total', async () => {
    renderPage();

    const general = await screen.findByRole('group', { name: 'General' });
    const routine = within(general).getByRole('button', {
      name: 'Rutina diaria 1 de 22 empezadas',
    });
    expect(routine).toHaveTextContent('1/22');
    expect(
      within(general).getByRole('button', { name: 'Viajes 1 de 1 empezadas' }),
    ).toHaveTextContent('1/1');

    const work = screen.getByRole('group', { name: 'Trabajo' });
    expect(
      within(work).getByRole('button', { name: 'Reuniones 2 de 3 empezadas' }),
    ).toHaveTextContent('2/3');

    expect(
      within(topicGroup()).getByRole('button', { name: 'Todos 4 de 26 empezadas' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('filtrar por tema y por nivel actualiza la URL y la petición', async () => {
    const requests = spyOnWords();
    const user = userEvent.setup();
    const { router } = renderPage();

    await screen.findByRole('article', { name: 'postpone' });
    expect(requests.at(-1)).toEqual({ scope: 'mine', page: '1', pageSize: '20' });

    await user.click(within(topicGroup()).getByRole('button', { name: /^Reuniones/ }));
    expect(router.state.location.search).toBe('?topic=meetings');
    expect(await screen.findByText('3 palabras')).toBeInTheDocument();
    expect(requests.at(-1)).toEqual({
      topicId: meetingsId,
      scope: 'mine',
      page: '1',
      pageSize: '20',
    });

    await user.click(within(levelGroup()).getByRole('button', { name: 'B1' }));
    expect(router.state.location.search).toBe('?topic=meetings&level=B1');
    expect(await screen.findByText('1 palabra')).toBeInTheDocument();
    expect(requests.at(-1)).toEqual({
      topicId: meetingsId,
      scope: 'mine',
      cefrLevel: 'B1',
      page: '1',
      pageSize: '20',
    });
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(within(levelGroup()).getByRole('button', { name: 'B1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(within(topicGroup()).getByRole('button', { name: /^Todos/ }));
    expect(router.state.location.search).toBe('?level=B1');
    expect(await screen.findByText('23 palabras')).toBeInTheDocument();
    expect(requests.at(-1)).toEqual({ scope: 'mine', cefrLevel: 'B1', page: '1', pageSize: '20' });
  });

  it('el filtro de nivel ofrece A1, A2, B1 y B2, y A1 filtra por cefrLevel=A1', async () => {
    const requests = spyOnWords();
    const user = userEvent.setup();
    const { router } = renderPage();

    await screen.findByRole('article', { name: 'postpone' });
    const chips = within(levelGroup()).getAllByRole('button');
    expect(chips.map((chip) => chip.textContent)).toEqual(['Todos', 'A1', 'A2', 'B1', 'B2']);

    await user.click(within(levelGroup()).getByRole('button', { name: 'A1' }));
    expect(router.state.location.search).toBe('?level=A1');
    expect(within(levelGroup()).getByRole('button', { name: 'A1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await waitFor(() =>
      expect(requests.at(-1)).toEqual({
        scope: 'mine',
        cefrLevel: 'A1',
        page: '1',
        pageSize: '20',
      }),
    );
  });

  it('aplica los filtros de la URL desde el inicio', async () => {
    const requests = spyOnWords();
    renderPage('/vocabulary?topic=meetings&level=B1');

    expect(await screen.findByRole('article', { name: 'postpone' })).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(requests).toEqual([
      { topicId: meetingsId, scope: 'mine', cefrLevel: 'B1', page: '1', pageSize: '20' },
    ]);
    expect(within(topicGroup()).getByRole('button', { name: /^Reuniones/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(levelGroup()).getByRole('button', { name: 'B1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('el botón "Filtros" (solo en celular) pliega el panel y cuenta los filtros activos', async () => {
    const user = userEvent.setup();
    renderPage('/vocabulary?topic=meetings&level=B1');
    await screen.findByRole('article', { name: 'postpone' });

    const toggle = screen.getByRole('button', { name: 'Filtros 2 activos' });
    const panel = document.getElementById(toggle.getAttribute('aria-controls')!)!;
    expect(panel).toContainElement(topicGroup());
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(panel).toHaveClass('hidden', 'sm:flex');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(panel).not.toHaveClass('hidden');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('pagina con "Anterior" y "Siguiente"', async () => {
    const requests = spyOnWords();
    const user = userEvent.setup();
    const { router } = renderPage();

    await screen.findByRole('article', { name: 'postpone' });
    const pagination = screen.getByRole('navigation', { name: 'Paginación' });
    expect(within(pagination).getByText('Página 1 de 2')).toBeInTheDocument();
    expect(within(pagination).getByRole('button', { name: 'Anterior' })).toBeDisabled();

    await user.click(within(pagination).getByRole('button', { name: 'Siguiente' }));

    expect(router.state.location.search).toBe('?page=2');
    expect(await within(pagination).findByText('Página 2 de 2')).toBeInTheDocument();
    expect(requests.at(-1)).toEqual({ scope: 'mine', page: '2', pageSize: '20' });
    expect(screen.getAllByRole('article')).toHaveLength(6);
    expect(within(pagination).getByRole('button', { name: 'Siguiente' })).toBeDisabled();
    expect(within(pagination).getByRole('button', { name: 'Anterior' })).toBeEnabled();
  });

  it('cambiar un filtro vuelve a la primera página', async () => {
    const user = userEvent.setup();
    const { router } = renderPage('/vocabulary?page=2');

    expect(await screen.findByText('Página 2 de 2')).toBeInTheDocument();
    await user.click(within(levelGroup()).getByRole('button', { name: 'B1' }));

    expect(router.state.location.search).toBe('?level=B1');
    expect(await screen.findByText('Página 1 de 2')).toBeInTheDocument();
  });

  it('muestra el estado vacío y "Limpiar filtros" quita todos los filtros', async () => {
    const user = userEvent.setup();
    const { router } = renderPage('/vocabulary?topic=travel&level=A2');

    expect(await screen.findByText('No hay palabras con estos filtros')).toBeInTheDocument();
    expect(screen.getByText('0 palabras')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Paginación' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));

    expect(router.state.location.search).toBe('');
    expect(await screen.findByText('26 palabras')).toBeInTheDocument();
    expect(screen.queryByText('No hay palabras con estos filtros')).not.toBeInTheDocument();
  });

  it('un tema desconocido en la URL muestra el estado vacío sin pedir palabras', async () => {
    const requests = spyOnWords();
    renderPage('/vocabulary?topic=no-existe');

    expect(await screen.findByText('No hay palabras con estos filtros')).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('muestra el error y, al reintentar, carga la lista', async () => {
    server.use(http.get(wordsUrl, serverError, { once: true }));
    const user = userEvent.setup();
    renderPage();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Ocurrió un error inesperado.');

    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('article', { name: 'postpone' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('con filtro de tema, si fallan los temas muestra el error y reintenta', async () => {
    server.use(http.get(topicsUrl, serverError, { once: true }));
    const user = userEvent.setup();
    renderPage('/vocabulary?topic=meetings');

    const alert = await screen.findByRole('alert');
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('3 palabras')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('el filtro "Estado" filtra por caja, se guarda en la URL y vuelve a la primera página', async () => {
    const requests = spyOnWords();
    const user = userEvent.setup();
    const { router } = renderPage('/vocabulary?page=2');

    await screen.findByText('Página 2 de 2');
    const boxGroup = screen.getByRole('group', { name: 'Estado' });
    expect(
      within(boxGroup)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Todas', 'Nuevas', 'Caja 1', 'Caja 2', 'Caja 3', 'Caja 4', 'Dominadas']);

    await user.click(within(boxGroup).getByRole('button', { name: 'Caja 2' }));
    expect(router.state.location.search).toBe('?box=2');
    expect(await screen.findByText('2 palabras')).toBeInTheDocument();
    expect(requests.at(-1)).toEqual({ scope: 'mine', box: '2', page: '1', pageSize: '20' });
    expect(screen.getAllByRole('article').map((a) => a.getAttribute('aria-labelledby'))).toEqual([
      'word-w-luggage',
      'word-w-postpone',
    ]);

    await user.click(within(boxGroup).getByRole('button', { name: 'Nuevas' }));
    expect(router.state.location.search).toBe('?box=new');
    expect(await screen.findByText('22 palabras')).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'postpone' })).not.toBeInTheDocument();

    await user.click(within(boxGroup).getByRole('button', { name: 'Dominadas' }));
    expect(router.state.location.search).toBe('?box=5');
    expect(await screen.findByText('1 palabra')).toBeInTheDocument();
    expect(wordCard('agenda')).toBeInTheDocument();
  });

  it('aplica el estado de la URL desde el inicio y combina con los demás filtros', async () => {
    const requests = spyOnWords();
    renderPage('/vocabulary?topic=meetings&box=new');

    expect(await screen.findByRole('article', { name: 'briefly' })).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(requests).toEqual([
      { topicId: meetingsId, scope: 'mine', box: 'new', page: '1', pageSize: '20' },
    ]);
    expect(
      within(screen.getByRole('group', { name: 'Estado' })).getByRole('button', {
        name: 'Nuevas',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  describe('insignias de caja', () => {
    beforeEach(() => freezeToday());
    afterEach(() => jest.useRealTimers());

    const dots = (card: HTMLElement) =>
      within(card)
        .getAllByTestId('box-dot')
        .map((dot) => dot.dataset.filled);

    it('nueva, caja N con puntos y próximo repaso, dominada y "toca hoy"', async () => {
      renderPage();
      await screen.findByRole('article', { name: 'postpone' });

      const fresh = wordCard('briefly');
      expect(within(fresh).getByText('Nueva')).toBeInTheDocument();
      expect(within(fresh).queryAllByTestId('box-dot')).toHaveLength(0);

      const postpone = wordCard('postpone');
      expect(within(postpone).getByText(/^Caja 2/)).toHaveTextContent('Caja 2 de 5');
      expect(dots(postpone)).toEqual(['true', 'true', 'false', 'false', 'false']);
      expect(within(postpone).getByText(/Próximo repaso/)).toHaveTextContent(
        'Próximo repaso: sábado 12 de diciembre',
      );

      const agenda = wordCard('agenda');
      expect(within(agenda).getByText(/Dominada/)).toHaveTextContent('Dominada (caja 5 de 5)');
      expect(dots(agenda)).toEqual(['true', 'true', 'true', 'true', 'true']);
      expect(within(agenda).getByText(/Próximo repaso/)).toHaveTextContent(
        'Próximo repaso: sábado 9 de enero de 2027',
      );

      const luggage = wordCard('luggage');
      expect(within(luggage).getByText(/^Caja 2/)).toBeInTheDocument();
      expect(within(luggage).getByText(/Toca repasarla hoy/)).toBeInTheDocument();
      expect(within(luggage).queryByText(/Próximo repaso/)).not.toBeInTheDocument();
    });
  });

  describe('alcance según el nivel de inglés', () => {
    // Usuario A2: las B1 son reto (postpone y luggage, empezadas, siguen en repaso) y las B2,
    // bloqueadas. Usuario A1: las B1 empezadas están 2 niveles por encima y quedan en pausa.
    const a2Resolver = createWordsResolver(undefined, undefined, { userLevel: 'A2' });
    const a1Resolver = createWordsResolver(undefined, undefined, { userLevel: 'A1' });
    const scopeGroup = () => screen.getByRole('group', { name: 'Alcance' });

    it('por defecto pide "hasta mi nivel" sin escribirlo en la URL', async () => {
      const requests = spyOnWords(a2Resolver);
      const { router } = renderPage();

      expect(await screen.findByText('2 palabras')).toBeInTheDocument();
      expect(router.state.location.search).toBe('');
      expect(requests).toEqual([{ scope: 'mine', page: '1', pageSize: '20' }]);
      expect(within(scopeGroup()).getByRole('button', { name: 'Hasta mi nivel' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(screen.getAllByRole('article').map((a) => a.getAttribute('aria-labelledby'))).toEqual([
        'word-w-agenda',
        'word-w-wake-up',
      ]);
    });

    it('"Todos" pide scope=all y se combina con el nivel exacto', async () => {
      const requests = spyOnWords(a2Resolver);
      const user = userEvent.setup();
      const { router } = renderPage();
      await screen.findByText('2 palabras');

      await user.click(within(scopeGroup()).getByRole('button', { name: 'Todos' }));
      expect(router.state.location.search).toBe('?scope=all');
      expect(await screen.findByText('26 palabras')).toBeInTheDocument();
      expect(requests.at(-1)).toEqual({ scope: 'all', page: '1', pageSize: '20' });

      await user.click(within(levelGroup()).getByRole('button', { name: 'B2' }));
      expect(router.state.location.search).toBe('?scope=all&level=B2');
      expect(await screen.findByText('1 palabra')).toBeInTheDocument();
      expect(requests.at(-1)).toEqual({
        scope: 'all',
        cefrLevel: 'B2',
        page: '1',
        pageSize: '20',
      });
    });

    it('"En pausa" pide scope=paused y explica qué son', async () => {
      const requests = spyOnWords(a1Resolver);
      const user = userEvent.setup();
      const { router } = renderPage();
      await waitFor(() => expect(requests).toHaveLength(1));
      expect(screen.queryByText(/Palabras empezadas de 2 o más niveles/)).not.toBeInTheDocument();

      await user.click(within(scopeGroup()).getByRole('button', { name: 'En pausa' }));
      expect(router.state.location.search).toBe('?scope=paused');
      expect(
        screen.getByText(
          'Palabras empezadas de 2 o más niveles por encima de tu nivel de inglés: vuelven al subir de nivel.',
        ),
      ).toBeInTheDocument();
      expect(scopeGroup()).toHaveAccessibleDescription(
        'Palabras empezadas de 2 o más niveles por encima de tu nivel de inglés: vuelven al subir de nivel.',
      );
      expect(await screen.findByRole('article', { name: 'postpone' })).toBeInTheDocument();
      expect(requests.at(-1)).toEqual({ scope: 'paused', page: '1', pageSize: '20' });
      expect(screen.getAllByRole('article')).toHaveLength(2);
      expect(wordCard('luggage')).toBeInTheDocument();
    });

    it('un alcance inválido en la URL usa "hasta mi nivel"', async () => {
      const requests = spyOnWords(a2Resolver);
      renderPage('/vocabulary?scope=otro');

      expect(await screen.findByText('2 palabras')).toBeInTheDocument();
      expect(requests).toEqual([{ scope: 'mine', page: '1', pageSize: '20' }]);
    });

    it('la tarjeta muestra "Reto" en el nivel siguiente y el candado más arriba', async () => {
      spyOnWords(a2Resolver);
      renderPage('/vocabulary?scope=all&topic=meetings');
      await screen.findByRole('article', { name: 'postpone' });

      expect(within(wordCard('postpone')).getByText('Reto')).toBeInTheDocument();
      // Palabra B2: se abre (como reto) al llegar a B1.
      expect(
        within(wordCard('briefly')).getByText('Se desbloquea al llegar a B1'),
      ).toBeInTheDocument();
      const agenda = within(wordCard('agenda'));
      expect(agenda.queryByText('Reto')).not.toBeInTheDocument();
      expect(agenda.queryByText(/Se desbloquea/)).not.toBeInTheDocument();
    });

    it('las palabras de prueba sin estado no muestran insignia', async () => {
      server.use(
        http.get(wordsUrl, () =>
          HttpResponse.json({ items: [fixtureWords[0]], total: 1, page: 1, pageSize: 20 }),
        ),
      );
      renderPage();
      const card = await screen.findByRole('article');
      expect(within(card).queryByText('Reto')).not.toBeInTheDocument();
      expect(within(card).queryByText(/Se desbloquea/)).not.toBeInTheDocument();
    });
  });
});
