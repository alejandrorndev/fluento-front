import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { routes } from '@/app/routes';
import { dashboardResolver, toDashboard, type DashboardOverrides } from '@/test/fixtures/dashboard';
import { createPlacementApi, PLACEMENT_ATTEMPT_ID } from '@/test/fixtures/placement';
import { createStudyApi, EXTRA_SESSION_ID, SESSION_ID } from '@/test/fixtures/study';
import { fixtureTopics } from '@/test/fixtures/vocabulary';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { freezeToday } from '@/test/today';

const dashboardUrl = apiUrl('/dashboard');
const meetingsId = fixtureTopics.find((topic) => topic.slug === 'meetings')!.id;
const travelId = fixtureTopics.find((topic) => topic.slug === 'travel')!.id;

const renderAt = (route = '/') => renderWithProviders(null, { route, routes });
const withDashboard = (overrides: DashboardOverrides) =>
  server.use(http.get(dashboardUrl, dashboardResolver(overrides)));
const greeting = () => screen.findByRole('heading', { name: '¡Hola, Estudiante!' });
const todayCard = () => screen.getByRole('heading', { name: 'Hoy' }).closest('div')!.parentElement!;

beforeEach(() => freezeToday());
afterEach(() => {
  jest.useRealTimers();
  server.events.removeAllListeners();
});

describe('panel', () => {
  it('muestra el esqueleto mientras carga', async () => {
    server.use(
      http.get(dashboardUrl, async () => {
        await delay('infinite');
        return HttpResponse.json({});
      }),
    );
    renderAt();

    expect(await screen.findByText('Cargando tu panel…')).toBeInTheDocument();
    expect(screen.getAllByTestId('skeleton')).not.toHaveLength(0);
  });

  it('saluda con el nombre y el nivel, y muestra racha, puntos, nivel y vocabulario', async () => {
    renderAt();

    expect(await greeting()).toBeInTheDocument();
    expect(screen.getByText('Tu nivel de inglés')).toHaveTextContent('Tu nivel de inglésB1');

    const streak = screen.getByRole('region', { name: 'Racha' });
    expect(streak).toHaveTextContent('4 días');
    expect(streak).toHaveTextContent('Tu récord: 9 días');
    const points = screen.getByRole('region', { name: 'Puntos' });
    expect(points).toHaveTextContent('420');
    expect(points).toHaveTextContent('Nivel 3');
    const level = screen.getByRole('region', { name: 'Progreso de nivel' });
    expect(within(level).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '420');

    const vocabulary = screen.getByRole('region', { name: 'Tu vocabulario' });
    const started = within(vocabulary).getByRole('progressbar', { name: 'Palabras empezadas' });
    expect(started).toHaveAttribute('aria-valuetext', '85 de 300 palabras');
    expect(started.firstElementChild).toHaveStyle({ width: '28%' });
    const mastered = within(vocabulary).getByRole('progressbar', { name: 'Palabras dominadas' });
    expect(mastered).toHaveAttribute('aria-valuetext', '12 de 300 palabras');
    expect(mastered.firstElementChild).toHaveStyle({ width: '4%' });
  });

  it('celebra cuando la racha actual es el récord', async () => {
    withDashboard({ game: { currentStreak: 9, longestStreak: 9 } });
    renderAt();

    await greeting();
    expect(screen.getByRole('region', { name: 'Racha' })).toHaveTextContent('¡Es tu récord!');
  });

  it('por estudiar: cuenta repasos y palabras nuevas, con selector de tema', async () => {
    renderAt();

    await greeting();
    const card = todayCard();
    expect(card).toHaveTextContent('12 repasos y 10 palabras nuevas te esperan');
    expect(await within(card).findByRole('group', { name: 'Elige un tema' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Estudiar ahora' })).toBeInTheDocument();
    expect(within(card).queryByText('Meta de hoy cumplida')).not.toBeInTheDocument();
  });

  it.each([
    [1, 0, '1 repaso te espera'],
    [0, 1, '1 palabra nueva te espera'],
    [3, 0, '3 repasos te esperan'],
    [1, 1, '1 repaso y 1 palabra nueva te esperan'],
  ])('con %i repasos y %i nuevas dice "%s"', async (dueReviews, newWordsAvailable, text) => {
    withDashboard({ today: { dueReviews, newWordsAvailable } });
    renderAt();

    await greeting();
    expect(todayCard()).toHaveTextContent(text);
  });

  it('con sesión abierta ofrece "Continuar" hacia la sesión', async () => {
    withDashboard({ today: { openSessionId: SESSION_ID } });
    renderAt();

    await greeting();
    const card = todayCard();
    expect(within(card).getByText('Tienes una sesión a medias')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Continuar' })).toHaveAttribute(
      'href',
      `/study/${SESSION_ID}`,
    );
    expect(within(card).queryByRole('button', { name: 'Estudiar ahora' })).not.toBeInTheDocument();
  });

  it('al día con fecha: "¡Estás al día!", el próximo repaso en español y la meta cumplida', async () => {
    withDashboard({
      game: { studiedToday: true },
      today: { dueReviews: 0, newWordsAvailable: 0, nextReviewOn: '2026-12-12' },
    });
    const user = userEvent.setup();
    const { router } = renderAt();

    await greeting();
    const card = todayCard();
    expect(within(card).getByText('¡Estás al día!')).toBeInTheDocument();
    expect(within(card).getByText(/Tu próximo repaso es el/)).toHaveTextContent(
      'Tu próximo repaso es el sábado 12 de diciembre.',
    );
    expect(within(card).getByText(/Meta de hoy cumplida/)).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Estudiar ahora' })).not.toBeInTheDocument();

    await user.click(within(card).getByRole('link', { name: 'Mi vocabulario' }));
    expect(router.state.location.pathname).toBe('/vocabulary');
  });

  it('al día sin fecha: invita a volver mañana', async () => {
    withDashboard({ today: { dueReviews: 0, newWordsAvailable: 0, nextReviewOn: null } });
    renderAt();

    await greeting();
    const card = todayCard();
    expect(within(card).getByText('¡Estás al día!')).toBeInTheDocument();
    expect(within(card).getByText(/Vuelve mañana/)).toBeInTheDocument();
    expect(within(card).queryByText(/Tu próximo repaso/)).not.toBeInTheDocument();
  });

  it('muestra el error y, al reintentar, carga el panel', async () => {
    server.use(
      http.get(
        dashboardUrl,
        () =>
          HttpResponse.json(
            { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado.' },
            { status: 500 },
          ),
        { once: true },
      ),
    );
    const user = userEvent.setup();
    renderAt();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Ocurrió un error inesperado.');
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));

    expect(await greeting()).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('el tema elegido se envía como topicId y lleva a la sesión', async () => {
    const api = createStudyApi();
    server.use(...api.handlers);
    const user = userEvent.setup();
    const { router } = renderAt();

    await greeting();
    const picker = await within(todayCard()).findByRole('group', { name: 'Elige un tema' });
    const meetings = within(picker).getByRole('button', { name: /^Reuniones/ });
    await user.click(meetings);
    expect(meetings).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Estudiar ahora' }));

    expect(await screen.findByRole('region', { name: 'Palabra nueva' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/study/${SESSION_ID}`);
    expect(api.startRequests).toEqual([{ topicId: meetingsId }]);
    // Sesión nueva con el tema pedido: sin aviso.
    expect(screen.queryByText(/Tenías una sesión a medias/)).not.toBeInTheDocument();
  });

  it('con "Todos" no envía tema', async () => {
    const api = createStudyApi();
    server.use(...api.handlers);
    const user = userEvent.setup();
    renderAt();

    await greeting();
    await user.click(screen.getByRole('button', { name: 'Estudiar ahora' }));

    await screen.findByRole('region', { name: 'Palabra nueva' });
    expect(api.startRequests).toEqual([{}]);
  });

  it('tras completar la sesión, el panel se actualiza: al día con fecha y meta cumplida', async () => {
    const api = createStudyApi({ studiedToday: false }, { openSessionTopicId: null });
    server.use(...api.handlers);
    api.answerInOrder([true, true, true]);
    const user = userEvent.setup();
    renderAt();

    await greeting();
    await user.click(within(todayCard()).getByRole('link', { name: 'Continuar' }));
    await user.click(await screen.findByRole('button', { name: 'Terminar sesión' }));
    await screen.findByRole('heading', { name: '¡Sesión completada!' });

    const nav = screen.getByRole('navigation', { name: 'Principal' });
    await user.click(within(nav).getByRole('link', { name: 'Inicio' }));

    expect(await screen.findByText('¡Estás al día!')).toBeInTheDocument();
    const card = todayCard();
    expect(within(card).getByText(/Tu próximo repaso es el/)).toHaveTextContent(
      'Tu próximo repaso es el lunes 14 de diciembre.',
    );
    expect(within(card).getByText(/Meta de hoy cumplida/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Racha' })).toHaveTextContent('5 días');
  });
});

describe('panel al día: seguir aprendiendo', () => {
  /** La sesión del día ya completada: el panel queda al día y el back simulado admite la extra. */
  function dailyDone(options: Parameters<typeof createStudyApi>[1] = {}) {
    const api = createStudyApi({ studiedToday: false }, { openSessionTopicId: null, ...options });
    server.use(...api.handlers);
    api.answerInOrder([true, true, true]);
    api.complete();
    return api;
  }

  const learnMoreRegion = () =>
    within(todayCard()).findByRole('region', { name: '¿Quieres seguir? Aprende 10 palabras más' });

  it('ofrece 10 palabras más con el tema elegido y envía mode: "extra"', async () => {
    const api = dailyDone();
    const user = userEvent.setup();
    const { router } = renderAt();

    await greeting();
    const region = await learnMoreRegion();
    expect(within(todayCard()).getByText('¡Estás al día!')).toBeInTheDocument();
    expect(
      within(region).getByText(
        'Ya cumpliste tu meta de hoy. Estas palabras son extra: no dan bono, pero suman puntos.',
      ),
    ).toBeInTheDocument();
    const picker = await within(region).findByRole('group', { name: 'Elige un tema' });
    await user.click(within(picker).getByRole('button', { name: /^Reuniones/ }));
    await user.click(within(region).getByRole('button', { name: 'Aprender 10 palabras más' }));

    expect(await screen.findByRole('region', { name: 'Palabra nueva' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/study/${EXTRA_SESSION_ID}`);
    expect(api.startRequests).toEqual([{ topicId: meetingsId, mode: 'extra' }]);
  });

  it('con el tema agotado lo avisa junto al selector', async () => {
    const api = dailyDone({ exhaustedTopicIds: [travelId] });
    const user = userEvent.setup();
    renderAt();

    await greeting();
    const region = await learnMoreRegion();
    const picker = await within(region).findByRole('group', { name: 'Elige un tema' });
    await user.click(within(picker).getByRole('button', { name: /^Viajes/ }));
    await user.click(within(region).getByRole('button', { name: 'Aprender 10 palabras más' }));

    expect(await within(region).findByRole('status')).toHaveTextContent(
      'En «Viajes» ya aprendiste todas las palabras. Prueba con otro tema.',
    );
    expect(api.startRequests).toEqual([{ topicId: travelId, mode: 'extra' }]);
  });

  it('sin palabras nunca vistas: "¡Aprendiste todas las palabras!" y sin botón', async () => {
    withDashboard({
      game: { studiedToday: true },
      today: { dueReviews: 0, newWordsAvailable: 0, nextReviewOn: '2026-12-12', unseenWords: 0 },
    });
    renderAt();

    await greeting();
    const card = todayCard();
    expect(within(card).getByText('¡Aprendiste todas las palabras!')).toBeInTheDocument();
    expect(
      within(card).queryByRole('button', { name: 'Aprender 10 palabras más' }),
    ).not.toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Mi vocabulario' })).toBeInTheDocument();
  });

  it('con cosas por estudiar no ofrece la sesión extra', async () => {
    renderAt();

    await greeting();
    expect(within(todayCard()).getByRole('button', { name: 'Estudiar ahora' })).toBeInTheDocument();
    expect(within(todayCard()).queryByText(/Aprende 10 palabras más/)).not.toBeInTheDocument();
  });
});

describe('fase 7: nivel de inglés en el panel', () => {
  const levelUp = { nextLevel: 'B2' as const, reason: 'mastery' as const };
  const levelUpCard = () => screen.queryByRole('region', { name: '¿Pasar a nivel de inglés B2?' });

  /** Panel con estado: la propuesta desaparece al subir de nivel o al descartarla. */
  function withLevelUpApi() {
    const state = {
      offered: true,
      cefrLevel: 'B1' as 'B1' | 'B2',
      patches: [] as unknown[],
      dismissals: 0,
    };
    server.use(
      http.get(dashboardUrl, () =>
        HttpResponse.json(
          toDashboard({
            user: { cefrLevel: state.cefrLevel },
            levelUp: state.offered ? levelUp : null,
          }),
        ),
      ),
      http.patch(apiUrl('/me'), async ({ request }) => {
        const body = (await request.json()) as { cefrLevel: 'B2' };
        state.patches.push(body);
        state.cefrLevel = body.cefrLevel;
        state.offered = false;
        return HttpResponse.json({
          name: 'Estudiante',
          cefrLevel: body.cefrLevel,
          levelChosen: true,
          levelSource: 'manual',
          levelChosenAt: '2026-12-16T10:00:00.000Z',
          kind: 'registered',
          email: 'estudiante@example.com',
          hasRecoveryCode: false,
        });
      }),
      http.post(apiUrl('/me/level-up/dismiss'), () => {
        state.dismissals += 1;
        state.offered = false;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    return state;
  }

  it('con un examen de nivel a medias ofrece "Continuar el examen"', async () => {
    server.use(...createPlacementApi({ openAnswered: 4 }).handlers);
    renderAt();

    const card = await screen.findByRole('region', {
      name: 'Tienes un examen de nivel de inglés a medias',
    });
    expect(within(card).getByRole('link', { name: 'Continuar el examen' })).toHaveAttribute(
      'href',
      `/placement/${PLACEMENT_ATTEMPT_ID}`,
    );
  });

  it('sin examen a medias no muestra el aviso', async () => {
    renderAt();

    await greeting();
    await waitFor(() =>
      expect(screen.queryByText(/examen de nivel de inglés a medias/)).toBeNull(),
    );
    expect(screen.queryByRole('link', { name: 'Continuar el examen' })).not.toBeInTheDocument();
  });

  it('sin levelUp no muestra la tarjeta de subir de nivel', async () => {
    renderAt();

    await greeting();
    expect(levelUpCard()).not.toBeInTheDocument();
  });

  it('con levelUp propone subir, hacer el examen o dejarlo para después', async () => {
    withLevelUpApi();
    renderAt();

    await greeting();
    const card = levelUpCard()!;
    expect(card).toHaveTextContent('Dominaste las palabras de tu nivel de inglés (B1).');
    expect(within(card).getByRole('button', { name: 'Subir a B2' })).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Hacer el examen' })).toHaveAttribute(
      'href',
      '/placement',
    );
    expect(within(card).getByRole('button', { name: 'Ahora no' })).toBeInTheDocument();
  });

  it('"Subir a B2" guarda el nivel con PATCH /me y oculta la tarjeta', async () => {
    const state = withLevelUpApi();
    const user = userEvent.setup();
    renderAt();

    await greeting();
    await user.click(within(levelUpCard()!).getByRole('button', { name: 'Subir a B2' }));

    await waitFor(() => expect(levelUpCard()).not.toBeInTheDocument());
    expect(state.patches).toEqual([{ cefrLevel: 'B2' }]);
    expect(await screen.findByText('Tu nivel de inglés')).toHaveTextContent('B2');
  });

  it('"Ahora no" llama a POST /me/level-up/dismiss y oculta la tarjeta', async () => {
    const state = withLevelUpApi();
    const user = userEvent.setup();
    renderAt();

    await greeting();
    await user.click(within(levelUpCard()!).getByRole('button', { name: 'Ahora no' }));

    expect(levelUpCard()).not.toBeInTheDocument();
    await waitFor(() => expect(state.dismissals).toBe(1));
    expect(levelUpCard()).not.toBeInTheDocument();
  });

  it('con palabras en pausa enlaza a Mi vocabulario filtrado por ellas', async () => {
    withDashboard({ today: { pausedWords: 3 } });
    renderAt();

    await greeting();
    expect(within(todayCard()).getByRole('link', { name: '3 palabras en pausa' })).toHaveAttribute(
      'href',
      '/vocabulary?scope=paused',
    );
  });

  it('una sola palabra en pausa va en singular; sin ninguna no hay enlace', async () => {
    withDashboard({ today: { pausedWords: 1 } });
    renderAt();

    await greeting();
    expect(
      within(todayCard()).getByRole('link', { name: '1 palabra en pausa' }),
    ).toBeInTheDocument();
  });

  it('sin palabras en pausa no muestra el enlace', async () => {
    renderAt();

    await greeting();
    expect(within(todayCard()).queryByRole('link', { name: /en pausa/ })).not.toBeInTheDocument();
  });

  it('nivel agotado y al día: lo avisa y ofrece la sesión reto en lugar de la extra', async () => {
    withDashboard({
      game: { studiedToday: true },
      today: {
        dueReviews: 0,
        newWordsAvailable: 0,
        nextReviewOn: '2026-12-12',
        unseenWords: 40,
        levelExhausted: true,
      },
    });
    renderAt();

    await greeting();
    const card = todayCard();
    expect(card).toHaveTextContent(
      'Ya viste todas las palabras de tu nivel de inglés: repasa para consolidar, prueba una sesión reto o sube de nivel.',
    );
    expect(
      within(card).getByRole('button', { name: 'Sesión reto (5 palabras de B2)' }),
    ).toBeInTheDocument();
    expect(
      within(card).queryByRole('button', { name: 'Aprender 10 palabras más' }),
    ).not.toBeInTheDocument();
  });

  it('nivel agotado con repasos pendientes: deja estudiar y avisa debajo', async () => {
    withDashboard({ today: { dueReviews: 4, newWordsAvailable: 0, levelExhausted: true } });
    renderAt();

    await greeting();
    const card = todayCard();
    expect(within(card).getByRole('button', { name: 'Estudiar ahora' })).toBeInTheDocument();
    expect(card).toHaveTextContent('Ya viste todas las palabras de tu nivel de inglés');
  });

  it('la sesión reto del panel se pide con mode: "challenge"', async () => {
    const api = createStudyApi({}, { openSessionTopicId: null });
    server.use(...api.handlers);
    api.answerInOrder([true, true, true]);
    api.complete();
    withDashboard({
      today: { dueReviews: 0, newWordsAvailable: 0, unseenWords: 40, levelExhausted: true },
    });
    const user = userEvent.setup();
    const { router } = renderAt();

    await greeting();
    await user.click(
      within(todayCard()).getByRole('button', { name: 'Sesión reto (5 palabras de B2)' }),
    );

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/study\//));
    expect(api.startRequests).toEqual([{ mode: 'challenge' }]);
  });

  it('en B2 no hay sesión reto', async () => {
    withDashboard({
      user: { cefrLevel: 'B2' },
      today: { dueReviews: 0, newWordsAvailable: 0, unseenWords: 40, levelExhausted: true },
    });
    renderAt();

    await greeting();
    expect(
      within(todayCard()).queryByRole('button', { name: /Sesión reto/ }),
    ).not.toBeInTheDocument();
  });

  it('la historia siguiente de reto lleva la marca "Reto"', async () => {
    withDashboard({
      stories: {
        endingsFound: 1,
        endingsTotal: 18,
        next: {
          slug: 'the-mountain-trip',
          title: 'La excursión a la montaña',
          isChallenge: true,
        },
      },
    });
    renderAt();

    await greeting();
    const stories = screen.getByRole('region', { name: /Historias/ });
    expect(stories).toHaveTextContent(/Siguiente · \S* ?Reto/);
  });

  it('el diálogo siguiente de reto lleva la marca "Reto"', async () => {
    withDashboard({
      dialogues: {
        completed: 3,
        total: 20,
        next: {
          slug: 'job-interview',
          title: 'La entrevista de trabajo',
          cefrLevel: 'B1',
          isChallenge: true,
        },
      },
    });
    renderAt();

    await greeting();
    const dialogues = screen.getByRole('region', { name: /Diálogos/ });
    expect(dialogues).toHaveTextContent(/Siguiente · B1 · \S* ?Reto/);
  });
});
