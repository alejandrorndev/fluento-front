import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { routes } from '@/app/routes';
import { dashboardResolver, type DashboardOverrides } from '@/test/fixtures/dashboard';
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
