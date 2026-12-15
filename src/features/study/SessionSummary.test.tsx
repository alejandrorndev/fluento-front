import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { achievement } from '@/test/fixtures/achievements';
import type { UserGameState } from '@/test/fixtures/gamification';
import { createStudyApi, EXTRA_SESSION_ID, SESSION_ID } from '@/test/fixtures/study';
import { fixtureTopics } from '@/test/fixtures/vocabulary';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { StudySessionPage } from './StudySessionPage';

const routes = [
  { path: '/', element: <h1>Inicio</h1> },
  { path: '/study/:sessionId', element: <StudySessionPage /> },
  { path: '/vocabulary', element: <h1>Mi vocabulario</h1> },
];

/** Sesión de 3 aciertos (10 + 10 + 15 = 35 puntos) ya completada con el estado de juego dado. */
async function renderCompleted(game: Partial<UserGameState>) {
  const api = createStudyApi(game);
  server.use(...api.handlers);
  api.answerInOrder([true, true, true]);
  api.complete();
  renderWithProviders(null, { route: `/study/${SESSION_ID}`, routes });
  await screen.findByRole('heading', { name: '¡Sesión completada!' });
  return api;
}

const points = () => screen.getByText('Puntos').nextSibling;
const levelProgress = () => screen.findByRole('region', { name: 'Progreso de nivel' });

describe('resumen de sesión: juego', () => {
  it('primera sesión del día: bono aparte, racha que sube y barra de nivel', async () => {
    await renderCompleted({ totalPoints: 420, currentStreak: 4, longestStreak: 9 });

    expect(points()).toHaveTextContent('65');
    expect(screen.getByText(/primera sesión del día/)).toHaveTextContent('+30 ⭐puntos');
    expect(screen.getByText('5 días seguidos')).toBeInTheDocument();
    expect(screen.getByText('¡Tu racha sigue creciendo! Vuelve mañana.')).toBeInTheDocument();
    expect(screen.queryByText(/Subiste al nivel/)).not.toBeInTheDocument();

    // 420 + 65 = 485: nivel 3 (400–900).
    const level = await levelProgress();
    expect(within(level).getByText('Nivel 3')).toBeInTheDocument();
    const bar = within(level).getByRole('progressbar', { name: 'Puntos para el nivel 4' });
    expect(bar).toHaveAttribute('aria-valuenow', '485');
    expect(bar).toHaveAttribute('aria-valuemin', '400');
    expect(bar).toHaveAttribute('aria-valuemax', '900');
    expect(within(level).getByText(/para el nivel 4/)).toHaveTextContent(
      'Faltan 415 ⭐puntos para el nivel 4',
    );
  });

  it('otra sesión el mismo día: sin bono y la racha se mantiene', async () => {
    await renderCompleted({ totalPoints: 420, currentStreak: 4, studiedToday: true });

    expect(points()).toHaveTextContent('35');
    expect(screen.queryByText(/primera sesión del día/)).not.toBeInTheDocument();
    expect(screen.getByText('4 días seguidos')).toBeInTheDocument();
    expect(screen.getByText('Ya estudiaste hoy: tu racha está a salvo.')).toBeInTheDocument();
  });

  it('al cruzar el umbral muestra "¡Subiste al nivel N!"', async () => {
    // 80 + 35 + 30 = 145: del nivel 1 al 2.
    await renderCompleted({ totalPoints: 80, currentStreak: 1, longestStreak: 3 });

    expect(screen.getByRole('heading', { name: '¡Subiste al nivel 2!' })).toBeInTheDocument();
    expect(within(await levelProgress()).getByText('Nivel 2')).toBeInTheDocument();
  });

  it('sin subida de nivel no hay tarjeta de nivel nuevo', async () => {
    await renderCompleted({ totalPoints: 100, studiedToday: true });

    expect(screen.queryByRole('heading', { name: /Subiste al nivel/ })).not.toBeInTheDocument();
  });

  it('con la racha rota empieza una racha nueva', async () => {
    await renderCompleted({ currentStreak: 0, longestStreak: 6 });

    expect(screen.getByText('1 día seguido')).toBeInTheDocument();
    expect(
      screen.getByText('¡Empezaste una racha nueva! Vuelve mañana para mantenerla.'),
    ).toBeInTheDocument();
  });

  it('al superar el récord lo celebra (isNewStreakRecord)', async () => {
    await renderCompleted({ currentStreak: 9, longestStreak: 9 });

    expect(screen.getByText('10 días seguidos')).toBeInTheDocument();
    expect(screen.getByText('¡Nuevo récord de racha!')).toBeInTheDocument();
  });

  it('empatar el récord no es un récord nuevo', async () => {
    await renderCompleted({ currentStreak: 8, longestStreak: 9 });

    expect(screen.getByText('9 días seguidos')).toBeInTheDocument();
    expect(screen.getByText('¡Tu racha sigue creciendo! Vuelve mañana.')).toBeInTheDocument();
    expect(screen.queryByText('¡Nuevo récord de racha!')).not.toBeInTheDocument();
  });

  it('la primera racha de todas lo dice', async () => {
    await renderCompleted({ currentStreak: 0, longestStreak: 0 });

    expect(screen.getByText('1 día seguido')).toBeInTheDocument();
    expect(
      screen.getByText('¡Empezaste tu primera racha! Vuelve mañana para mantenerla.'),
    ).toBeInTheDocument();
  });

  it('al completar desde la sesión la barra muestra los totales con el bono', async () => {
    const api = createStudyApi({ totalPoints: 420 });
    server.use(...api.handlers);
    api.answerInOrder([true, true, true]);
    const statsRequests: string[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/me/stats')) statsRequests.push(request.url);
    });
    const user = userEvent.setup();
    renderWithProviders(null, { route: `/study/${SESSION_ID}`, routes });

    await user.click(await screen.findByRole('button', { name: 'Terminar sesión' }));

    const level = await levelProgress();
    expect(within(level).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '485');
    expect(statsRequests).toHaveLength(1);
    server.events.removeAllListeners();
  });
});

describe('resumen de sesión: logros', () => {
  const toasts = () => screen.getByRole('region', { name: 'Avisos' });

  /** Responde todo bien y pulsa "Terminar sesión" con el back simulado dado. */
  async function finishSession(options: Parameters<typeof createStudyApi>[1]) {
    const api = createStudyApi({ studiedToday: true }, options);
    server.use(...api.handlers);
    api.answerInOrder([true, true, true]);
    const user = userEvent.setup();
    const { queryClient } = renderWithProviders(null, { route: `/study/${SESSION_ID}`, routes });
    const finish = await screen.findByRole('button', { name: 'Terminar sesión' });
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');
    await user.click(finish);
    await screen.findByRole('heading', { name: '¡Sesión completada!' });
    return { invalidate };
  }

  it('al completar avisa cada logro, muestra sus tarjetas y pone al día logros y panel', async () => {
    const { invalidate } = await finishSession({
      newAchievements: [achievement('first-session'), achievement('perfect-session')],
    });

    const cards = screen.getByRole('region', { name: '¡Logros desbloqueados!' });
    expect(within(cards).getByText('Primer paso')).toBeInTheDocument();
    expect(within(cards).getByText('Completa tu primera sesión de estudio.')).toBeInTheDocument();
    expect(within(cards).getByText('Sin errores')).toBeInTheDocument();
    expect(within(cards).getByRole('link', { name: /Ver mis logros/ })).toHaveAttribute(
      'href',
      '/achievements',
    );

    const statuses = within(toasts()).getAllByRole('status');
    expect(statuses).toHaveLength(2);
    expect(statuses[0]).toHaveTextContent(/¡Logro desbloqueado!\s*Primer paso/);
    expect(statuses[1]).toHaveTextContent(/¡Logro desbloqueado!\s*Sin errores/);

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['achievements'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
  });

  it('sin logros nuevos no hay tarjetas ni avisos', async () => {
    const { invalidate } = await finishSession({});

    expect(
      screen.queryByRole('region', { name: /Logros? desbloqueados?/ }),
    ).not.toBeInTheDocument();
    expect(within(toasts()).queryByRole('status')).not.toBeInTheDocument();
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ['achievements'] });
  });

  it('al recargar una sesión ya completada no repite las tarjetas', async () => {
    await renderCompleted({ studiedToday: true });

    expect(
      screen.queryByRole('region', { name: /Logros? desbloqueados?/ }),
    ).not.toBeInTheDocument();
  });
});

describe('resumen de sesión: seguir aprendiendo', () => {
  const meetingsId = fixtureTopics.find((topic) => topic.slug === 'meetings')!.id;
  const travelId = fixtureTopics.find((topic) => topic.slug === 'travel')!.id;

  /** La sesión del día (con el tema dado) ya completada; el back simulado admite la extra. */
  async function renderDailyDone(options: Parameters<typeof createStudyApi>[1] = {}) {
    const api = createStudyApi({ studiedToday: false }, { openSessionTopicId: null, ...options });
    server.use(...api.handlers);
    api.answerInOrder([true, true, true]);
    api.complete();
    const user = userEvent.setup();
    const { router } = renderWithProviders(null, { route: `/study/${SESSION_ID}`, routes });
    await screen.findByRole('heading', { name: '¡Sesión completada!' });
    return { api, user, router };
  }

  const learnMore = () => screen.findByRole('button', { name: 'Aprender 10 palabras más' });

  it('"Aprender 10 palabras más" pide una sesión extra y la abre', async () => {
    const { api, user, router } = await renderDailyDone();

    expect(
      screen.getByText(
        'Ya cumpliste tu meta de hoy. Estas palabras son extra: no dan bono, pero suman puntos.',
      ),
    ).toBeInTheDocument();
    await user.click(await learnMore());

    expect(await screen.findByRole('region', { name: 'Palabra nueva' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/study/${EXTRA_SESSION_ID}`);
    expect(api.startRequests).toEqual([{ mode: 'extra' }]);
  });

  it('la sesión extra sigue con el tema de la sesión terminada', async () => {
    const { api, user } = await renderDailyDone({ openSessionTopicId: meetingsId });

    await user.click(await learnMore());

    await screen.findByRole('region', { name: 'Palabra nueva' });
    expect(api.startRequests).toEqual([{ topicId: meetingsId, mode: 'extra' }]);
    expect(api.session.topicId).toBe(meetingsId);
    expect(screen.queryByText(/Tenías una sesión a medias/)).not.toBeInTheDocument();
  });

  it('con el tema agotado lo avisa y deja seguir con todos los temas', async () => {
    const { api, user } = await renderDailyDone({
      openSessionTopicId: travelId,
      exhaustedTopicIds: [travelId],
    });

    await user.click(await learnMore());

    expect(await screen.findByRole('status')).toHaveTextContent(
      'En «Viajes» ya aprendiste todas las palabras.',
    );
    await user.click(screen.getByRole('button', { name: 'Aprender de todos los temas' }));

    await screen.findByRole('region', { name: 'Palabra nueva' });
    expect(api.startRequests).toEqual([{ topicId: travelId, mode: 'extra' }, { mode: 'extra' }]);
  });

  it('sin palabras nunca vistas celebra y enlaza a "Mi vocabulario" en lugar del botón', async () => {
    const { user, router } = await renderDailyDone({ unseenWords: 0 });

    expect(await screen.findByText('¡Aprendiste todas las palabras!')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Aprender 10 palabras más' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Mi vocabulario' }));
    expect(router.state.location.pathname).toBe('/vocabulary');
  });

  it('"Volver al inicio" lleva al panel', async () => {
    const { user, router } = await renderDailyDone();

    await user.click(screen.getByRole('link', { name: 'Volver al inicio' }));
    expect(router.state.location.pathname).toBe('/');
  });
});
