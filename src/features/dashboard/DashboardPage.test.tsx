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
import type { DashboardDailyGoalsDto } from './api';

const dashboardUrl = apiUrl('/dashboard');
const meetingsId = fixtureTopics.find((topic) => topic.slug === 'meetings')!.id;
const travelId = fixtureTopics.find((topic) => topic.slug === 'travel')!.id;

const renderAt = (route = '/') => renderWithProviders(null, { route, routes });
const withDashboard = (overrides: DashboardOverrides) =>
  server.use(http.get(dashboardUrl, dashboardResolver(overrides)));
const greeting = () => screen.findByRole('heading', { name: '¡Hola, Estudiante!' });
/** Celda protagonista: 🔥 racha, semana, metas de hoy y el botón principal. */
const todayCard = () =>
  screen.getByRole('region', { name: /^\d+ días? de racha$|^Empieza tu racha$/ });
const KEEP = 'Mantener mi racha';
/** Despliega el selector de tema del botón principal (plegado en el Inicio). */
const openTopics = async (user: ReturnType<typeof userEvent.setup>, scope: HTMLElement) =>
  user.click(within(scope).getByRole('button', { name: 'Elegir tema' }));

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

  it('saluda con el nombre y el nivel, y muestra racha, semana, puntos, nivel y vocabulario', async () => {
    renderAt();

    expect(await greeting()).toBeInTheDocument();
    expect(screen.getByText('Un poco cada día y lo consigues.')).toBeInTheDocument();
    expect(screen.getByText('Tu nivel de inglés')).toHaveTextContent('Tu nivel de inglésB1');

    const hero = todayCard();
    expect(hero).toHaveAccessibleName('4 días de racha');
    expect(hero).toHaveTextContent('Una sesión más y llegas a 5 días.');
    expect(hero).toHaveTextContent('Tu récord: 9 días');

    const points = screen.getByRole('region', { name: 'Puntos' });
    expect(points).toHaveTextContent('420');
    expect(points).toHaveTextContent('Nivel de juego 3');
    const gameLevel = within(points).getByRole('progressbar', { name: 'Puntos para el nivel 4' });
    expect(gameLevel).toHaveAttribute('aria-valuenow', '420');
    expect(gameLevel).toHaveAttribute('aria-valuemin', '400');
    expect(gameLevel).toHaveAttribute('aria-valuemax', '900');
    expect(points).toHaveTextContent('Faltan 480 puntos para el nivel 4');

    const level = screen.getByRole('region', { name: 'Nivel de inglés' });
    expect(level).toHaveTextContent('B1');
    // Una sola barra: el avance hacia el siguiente nivel, con su detalle.
    expect(within(level).getAllByRole('progressbar')).toHaveLength(1);
    expect(level).toHaveTextContent('Hacia B2 · 46 %');
    expect(level).toHaveTextContent('120/240 palabras consolidadas · gramática 1/4');
    const toNext = within(level).getByRole('progressbar', { name: 'Hacia B2' });
    expect(toNext).toHaveAttribute('aria-valuenow', '46');
    expect(toNext).toHaveAttribute('aria-valuetext', '46 %');
    expect(toNext.firstElementChild).toHaveStyle({ width: '46%' });
    expect(within(level).getByRole('link', { name: 'Ver todas las palabras' })).toHaveAttribute(
      'href',
      '/vocabulary',
    );
  });

  it('la semana es una lista de lunes a domingo con el estado de cada día', async () => {
    renderAt();

    await greeting();
    const week = within(todayCard()).getByRole('list', { name: 'Esta semana' });
    expect(
      within(week)
        .getAllByRole('listitem')
        .map((day) => day.textContent),
    ).toEqual([
      'Llunes: estudiado',
      'Mmartes: estudiado',
      'Xmiércoles: estudiado',
      'hoyJjueves (hoy): pendiente',
      'Vviernes: por llegar',
      'Ssábado: por llegar',
      'Ddomingo: por llegar',
    ]);
  });

  it('un día pasado sin estudiar y hoy ya estudiado se dicen así', async () => {
    withDashboard({
      game: { studiedToday: true, currentStreak: 1, longestStreak: 9 },
      week: [
        { date: '2026-12-07', weekday: 'L', studied: true, isToday: false },
        { date: '2026-12-08', weekday: 'M', studied: false, isToday: false },
        { date: '2026-12-09', weekday: 'X', studied: false, isToday: false },
        { date: '2026-12-10', weekday: 'J', studied: true, isToday: true },
        { date: '2026-12-11', weekday: 'V', studied: false, isToday: false },
        { date: '2026-12-12', weekday: 'S', studied: false, isToday: false },
        { date: '2026-12-13', weekday: 'D', studied: false, isToday: false },
      ],
    });
    renderAt();

    await greeting();
    const hero = todayCard();
    expect(hero).toHaveAccessibleName('1 día de racha');
    expect(hero).not.toHaveTextContent('Una sesión más');
    const week = within(hero).getByRole('list', { name: 'Esta semana' });
    expect(week).toHaveTextContent('martes: sin estudiar');
    expect(week).toHaveTextContent('jueves (hoy): estudiado');
  });

  it('sin racha invita a empezarla', async () => {
    withDashboard({ game: { currentStreak: 0, longestStreak: 0 } });
    renderAt();

    await greeting();
    const hero = todayCard();
    expect(hero).toHaveAccessibleName('Empieza tu racha');
    expect(hero).toHaveTextContent('Estudia hoy para empezar tu racha.');
    // Sin racha que perder, el botón dice lo de siempre.
    expect(within(hero).getByRole('button', { name: 'Estudiar ahora' })).toBeInTheDocument();
  });

  it('metas de hoy: cuántas van, una barra por meta y sin puntos por meta', async () => {
    withDashboard({
      dailyGoals: {
        items: [
          { id: 'session', done: 20, target: 20, completed: true },
          { id: 'newWords', done: 3, target: 8, completed: false },
          { id: 'dialogue', done: 0, target: 1, completed: false },
        ],
        completedCount: 1,
        total: 3,
      },
    });
    renderAt();

    await greeting();
    const goals = within(todayCard()).getByRole('region', { name: 'Metas de hoy · 1 de 3' });
    const items = within(goals).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('Completa tu sesión de hoy (cumplida)');
    expect(items[1]).toHaveTextContent('Aprende 8 palabras nuevas');
    expect(items[2]).toHaveTextContent('Practica un diálogo');

    const session = within(goals).getByRole('progressbar', { name: 'Sesión de hoy' });
    expect(session).toHaveAttribute('aria-valuenow', '20');
    expect(session).toHaveAttribute('aria-valuemax', '20');
    expect(session.firstElementChild).toHaveStyle({ width: '100%' });
    const words = within(goals).getByRole('progressbar', { name: 'Palabras nuevas' });
    expect(words).toHaveAttribute('aria-valuenow', '3');
    expect(words).toHaveAttribute('aria-valuemin', '0');
    expect(words).toHaveAttribute('aria-valuemax', '8');
    expect(words).toHaveAttribute('aria-valuetext', '3 de 8');
    expect(words.firstElementChild).toHaveStyle({ width: '38%' });
    const dialogue = within(goals).getByRole('progressbar', { name: 'Diálogo' });
    expect(dialogue).toHaveAttribute('aria-valuenow', '0');
    expect(dialogue).toHaveAttribute('aria-valuemax', '1');
    expect(goals).not.toHaveTextContent('+');
  });

  it('la sesión con todo respondido pero sin terminar no cuenta como cumplida', async () => {
    withDashboard({
      dailyGoals: {
        items: [{ id: 'session', done: 15, target: 15, completed: false }],
        completedCount: 0,
        total: 3,
      },
    });
    renderAt();

    await greeting();
    const goals = within(todayCard()).getByRole('region', { name: 'Metas de hoy · 0 de 3' });
    const [session] = within(goals).getAllByRole('listitem');
    expect(session).not.toHaveTextContent('(cumplida)');
    expect(session).toHaveTextContent('Falta terminarla');
    expect(within(goals).getByRole('progressbar', { name: 'Sesión de hoy' })).toHaveAttribute(
      'aria-valuetext',
      '15 de 15, falta terminarla',
    );
  });

  it('nivel de inglés: sin gramática en el nivel no la menciona; en el más alto, sin barra', async () => {
    withDashboard({ levelProgress: { grammarTotal: 0, grammarPassed: 0 } });
    const { unmount } = renderAt();

    await greeting();
    const level = () => screen.getByRole('region', { name: 'Nivel de inglés' });
    expect(level()).toHaveTextContent('120/240 palabras consolidadas');
    expect(level()).not.toHaveTextContent('gramática');
    unmount();

    withDashboard({
      user: { cefrLevel: 'B2' },
      levelProgress: {
        nextLevel: null,
        percent: 0,
        consolidated: 0,
        required: 0,
        grammarPassed: 0,
        grammarTotal: 0,
      },
    });
    renderAt();

    await greeting();
    expect(level()).toHaveTextContent('Nivel más alto disponible');
    expect(within(level()).queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('con una sola palabra nueva por día, la meta va en singular', async () => {
    withDashboard({
      dailyGoals: {
        items: [{ id: 'newWords', done: 0, target: 1, completed: false }],
        completedCount: 0,
        total: 3,
      },
    });
    renderAt();

    await greeting();
    expect(todayCard()).toHaveTextContent('Aprende 1 palabra nueva');
  });

  it('bonus pendiente: "+30", invita a completar las 3 metas y marca las cumplidas', async () => {
    withDashboard({
      dailyGoals: {
        items: [
          { id: 'session', done: 20, target: 20, completed: true },
          { id: 'newWords', done: 8, target: 8, completed: true },
          { id: 'dialogue', done: 0, target: 1, completed: false },
        ],
        completedCount: 2,
        total: 3,
      },
    });
    renderAt();

    await greeting();
    const bonus = screen.getByRole('region', { name: 'Bonus de racha' });
    expect(bonus).toHaveTextContent('+30');
    expect(bonus).toHaveTextContent('Completa las 3 metas de hoy y ganas el bonus de racha.');
    expect(within(bonus).queryByText('¡Bonus conseguido!')).not.toBeInTheDocument();
    const segments = within(bonus).getByRole('list', { name: 'Metas cumplidas: 2 de 3' });
    expect(
      within(segments)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Meta cumplida', 'Meta cumplida', 'Meta pendiente']);
  });

  it('bonus conseguido: lo celebra con sus puntos', async () => {
    withDashboard({
      game: { studiedToday: true },
      dailyGoals: {
        items: [
          { id: 'session', done: 20, target: 20, completed: true },
          { id: 'newWords', done: 8, target: 8, completed: true },
          { id: 'dialogue', done: 1, target: 1, completed: true },
        ],
        completedCount: 3,
        total: 3,
      },
      dailyBonus: { points: 50, awarded: true },
    });
    renderAt();

    await greeting();
    const bonus = screen.getByRole('region', { name: 'Bonus de racha' });
    expect(within(bonus).getByRole('status')).toHaveTextContent('¡Bonus conseguido!');
    expect(bonus).toHaveTextContent('+50');
    expect(
      within(bonus).getByRole('list', { name: 'Metas cumplidas: 3 de 3' }),
    ).toBeInTheDocument();
    expect(
      within(todayCard()).getByRole('region', { name: 'Metas de hoy · 3 de 3' }),
    ).toBeInTheDocument();
  });

  it('sin metas del back (aún sin publicar) no muestra ni las metas ni el bonus', async () => {
    withDashboard({ week: [], dailyGoals: { items: [], completedCount: 0, total: 3 } });
    renderAt();

    await greeting();
    expect(
      within(todayCard()).queryByRole('list', { name: 'Esta semana' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Metas de hoy/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Bonus de racha' })).not.toBeInTheDocument();
    expect(within(todayCard()).getByRole('button', { name: KEEP })).toBeInTheDocument();
    // Sin metas ni bonus, la siguiente lección acompaña a la racha a la izquierda.
    expect(screen.getByTestId('bento-left')).toContainElement(
      screen.getByRole('link', { name: /· Gramática/ }),
    );
  });

  it('celular primero: en el celular el botón va antes que las metas y la semana cabe en 320 px', async () => {
    renderAt();

    await greeting();
    const hero = todayCard();
    // Base (celular): las metas van al final; desde tablet recuperan el orden del diseño, salvo
    // con poco alto (celular en horizontal), donde el botón sigue antes que las metas.
    const goals = within(hero).getByRole('region', { name: /Metas de hoy/ }).parentElement!;
    expect(goals).toHaveClass('order-last', '@2xl/inicio:not-short:order-none');
    expect(goals).not.toHaveClass('@2xl/inicio:order-none');
    expect(within(hero).getByTestId('today-actions')).not.toHaveClass('order-last');
    // 7 círculos de 28 px con 4 px de separación (220 px) en el celular; 32 px desde @sm.
    const week = within(hero).getByRole('list', { name: 'Esta semana' });
    expect(week).toHaveClass('gap-1', '@sm:gap-1.5');
    within(week)
      .getAllByRole('listitem')
      .forEach((day) => expect(day.firstElementChild).toHaveClass('size-7', '@sm:size-8'));
    // Títulos cortos de las metas en el celular.
    expect(within(hero).getByText('Sesión de hoy')).toHaveClass('@sm:hidden');
    expect(within(hero).getByText('Completa tu sesión de hoy')).toHaveClass('hidden', '@sm:inline');
  });

  it('la celda de puntos enlaza a Logros', async () => {
    const user = userEvent.setup();
    const { router } = renderAt();

    await greeting();
    const points = screen.getByRole('region', { name: 'Puntos' });
    await user.click(within(points).getByRole('link', { name: 'Logros 7/20' }));
    expect(router.state.location.pathname).toBe('/achievements');
  });

  it('siguiente lección de gramática y franja Practicar con sus accesos', async () => {
    renderAt();

    await greeting();
    expect(
      screen.getByRole('link', { name: /^Siguiente lección · Gramática Artículos a \/ an \/ the/ }),
    ).toHaveAttribute('href', '/grammar/articles');

    const practice = screen.getByRole('navigation', { name: 'Practicar' });
    const links = within(practice).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/survival',
      '/dialogues/job-interview-intro',
      '/stories/the-mountain-trip',
      '/listening',
    ]);
    expect(within(practice).getByRole('button', { name: 'Ver todo' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('celebra cuando la racha actual es el récord', async () => {
    withDashboard({ game: { currentStreak: 9, longestStreak: 9 } });
    renderAt();

    await greeting();
    expect(todayCard()).toHaveTextContent('¡Es tu récord!');
  });

  it('por estudiar con la racha en juego: "Mantener mi racha", lo que espera y el tema plegado', async () => {
    const user = userEvent.setup();
    renderAt();

    await greeting();
    const card = todayCard();
    expect(card).toHaveTextContent('12 repasos + 10 nuevas · ~11 min');
    expect(within(card).getByRole('button', { name: KEEP })).toBeEnabled();
    expect(within(card).queryByRole('button', { name: 'Estudiar ahora' })).not.toBeInTheDocument();
    expect(within(card).queryByText('Meta de hoy cumplida')).not.toBeInTheDocument();

    const toggle = within(card).getByRole('button', { name: 'Elegir tema' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(card).queryByRole('group', { name: 'Elige un tema' })).not.toBeInTheDocument();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(await within(card).findByRole('group', { name: 'Elige un tema' })).toBeInTheDocument();
  });

  it('por estudiar con la racha ya a salvo hoy: "Estudiar ahora"', async () => {
    withDashboard({ game: { studiedToday: true } });
    renderAt();

    await greeting();
    const card = todayCard();
    expect(within(card).getByRole('button', { name: 'Estudiar ahora' })).toBeEnabled();
    expect(within(card).getByText(/Meta de hoy cumplida/)).toBeInTheDocument();
    expect(card).not.toHaveTextContent('Una sesión más');
  });

  it.each([
    [1, 0, '1 repaso te espera'],
    [0, 1, '1 palabra nueva te espera'],
    [3, 0, '3 repasos te esperan'],
    [1, 1, '1 repaso y 1 palabra nueva te esperan'],
  ])(
    'racha a salvo: con %i repasos y %i nuevas dice "%s"',
    async (dueReviews, newWordsAvailable, text) => {
      withDashboard({ game: { studiedToday: true }, today: { dueReviews, newWordsAvailable } });
      renderAt();

      await greeting();
      expect(todayCard()).toHaveTextContent(text);
    },
  );

  it.each([
    [1, 0, '1 repaso · ~1 min'],
    [0, 1, '1 nueva · ~1 min'],
    [4, 6, '4 repasos + 6 nuevas · ~5 min'],
  ])(
    'racha en juego: con %i repasos y %i nuevas el botón dice "%s"',
    async (dueReviews, newWordsAvailable, text) => {
      withDashboard({ today: { dueReviews, newWordsAvailable } });
      renderAt();

      await greeting();
      expect(todayCard()).toHaveTextContent(text);
    },
  );

  it('con sesión abierta y la racha en juego, "Mantener mi racha" lleva a la sesión', async () => {
    withDashboard({ today: { openSessionId: SESSION_ID } });
    renderAt();

    await greeting();
    const card = todayCard();
    expect(within(card).getByText('Tienes una sesión a medias')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: KEEP })).toHaveAttribute(
      'href',
      `/study/${SESSION_ID}`,
    );
    expect(within(card).queryByRole('button', { name: KEEP })).not.toBeInTheDocument();
  });

  it('con sesión abierta y la racha a salvo, ofrece "Continuar"', async () => {
    withDashboard({ game: { studiedToday: true }, today: { openSessionId: SESSION_ID } });
    renderAt();

    await greeting();
    expect(within(todayCard()).getByRole('link', { name: 'Continuar' })).toHaveAttribute(
      'href',
      `/study/${SESSION_ID}`,
    );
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
    expect(within(card).queryByRole('button', { name: KEEP })).not.toBeInTheDocument();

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
    await openTopics(user, todayCard());
    const picker = await within(todayCard()).findByRole('group', { name: 'Elige un tema' });
    const meetings = within(picker).getByRole('button', { name: /^Reuniones/ });
    await user.click(meetings);
    expect(meetings).toHaveAttribute('aria-pressed', 'true');
    expect(
      within(todayCard()).getByRole('button', { name: /^Tema: Reuniones/ }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: KEEP }));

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
    await user.click(screen.getByRole('button', { name: KEEP }));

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
    // Las respuestas ya contaron para la racha de hoy: "Continuar", no "Mantener mi racha".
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
    expect(card).toHaveAccessibleName('5 días de racha');
    expect(within(card).getByRole('list', { name: 'Esta semana' })).toHaveTextContent(
      'jueves (hoy): estudiado',
    );
    expect(within(card).getByRole('region', { name: 'Metas de hoy · 1 de 3' })).toBeInTheDocument();
  });
});

describe('reparto del Inicio según el día', () => {
  const allDone: DashboardDailyGoalsDto = {
    items: [
      { id: 'session', done: 20, target: 20, completed: true },
      { id: 'newWords', done: 10, target: 10, completed: true },
      { id: 'dialogue', done: 1, target: 1, completed: true },
    ],
    completedCount: 3,
    total: 3,
  };
  const upToDate = { dueReviews: 0, newWordsAvailable: 0, nextReviewOn: '2026-12-12' };
  const practice = () => screen.getByRole('navigation', { name: 'Practicar' });
  const nextLesson = () => screen.getByRole('link', { name: /· Gramática/ });
  const bonusCard = () => screen.getByRole('region', { name: 'Bonus de racha' });
  const left = () => screen.getByTestId('bento-left');
  const right = () => screen.getByTestId('bento-right');

  it('estado normal: barras de metas; a la izquierda la racha y la siguiente lección', async () => {
    renderAt();

    await greeting();
    const card = todayCard();
    expect(within(card).getAllByRole('progressbar')).toHaveLength(3);
    expect(within(card).getByRole('button', { name: KEEP })).toBeInTheDocument();
    // Escritorio: dos columnas con su alto natural (nada se estira entre filas).
    expect(left()).toContainElement(card);
    expect(left()).toContainElement(nextLesson());
    expect(right()).toContainElement(bonusCard());
    expect(right()).toContainElement(practice());
    expect(card.className).not.toMatch(/row-span|justify-between/);
    // Celular y tablet: las columnas no generan caja y el orden lo dan las celdas.
    expect(left()).toHaveClass('contents', '@4xl/inicio:flex');
    expect(card).toHaveClass('order-1', '@4xl/inicio:order-none');
    expect(bonusCard()).toHaveClass('order-2');
    expect(nextLesson()).toHaveClass('order-5');
    expect(practice()).toHaveClass('order-6');
  });

  it('al día con metas pendientes: barras y Practicar en la columna derecha', async () => {
    withDashboard({
      game: { studiedToday: true },
      today: upToDate,
      dailyGoals: {
        ...allDone,
        items: [
          { id: 'session', done: 20, target: 20, completed: true },
          { id: 'newWords', done: 10, target: 10, completed: true },
          { id: 'dialogue', done: 0, target: 1, completed: false },
        ],
        completedCount: 2,
      },
    });
    renderAt();

    await greeting();
    const card = todayCard();
    expect(within(card).getByRole('region', { name: 'Metas de hoy · 2 de 3' })).toBeInTheDocument();
    expect(within(card).getAllByRole('progressbar')).toHaveLength(3);
    expect(within(card).getByText(/Meta de hoy cumplida/)).toBeInTheDocument();
    expect(left()).toContainElement(nextLesson());
    expect(right()).toContainElement(practice());
  });

  it('día cumplido con bonus: una línea de celebración y la celda compacta', async () => {
    withDashboard({
      game: { studiedToday: true },
      today: upToDate,
      dailyGoals: allDone,
      dailyBonus: { points: 50, awarded: true },
    });
    const user = userEvent.setup();
    renderAt();

    await greeting();
    const card = todayCard();
    const goals = within(card).getByRole('region', { name: 'Metas de hoy · 3 de 3' });
    expect(goals).toHaveTextContent('Metas de hoy · 3 de 3');
    expect(goals).toHaveTextContent('Bonus de racha: +50 puntos conseguido');
    // Las barras y la píldora de la meta se sustituyen por la línea de celebración.
    expect(within(card).queryByRole('progressbar')).not.toBeInTheDocument();
    expect(within(card).queryByText(/Meta de hoy cumplida/)).not.toBeInTheDocument();
    expect(within(card).getByText('¡Estás al día!')).toBeInTheDocument();
    // Dos botones en una fila, sin textos largos, y el tema plegado.
    expect(within(card).getByRole('button', { name: 'Aprender más palabras' })).toBeInTheDocument();
    expect(
      within(card).getByRole('button', { name: 'Sesión reto (5 palabras de B2)' }),
    ).toBeInTheDocument();
    expect(within(card).queryByText(/Estas palabras son extra/)).not.toBeInTheDocument();
    expect(within(card).queryByText(/No cuentan en tu cupo/)).not.toBeInTheDocument();
    const topics = within(card).getByRole('button', { name: 'Elegir tema' });
    expect(topics).toHaveAttribute('aria-expanded', 'false');
    await user.click(topics);
    expect(await within(card).findByRole('group', { name: 'Elige un tema' })).toBeInTheDocument();
    // Escritorio: la racha es corta; el bonus pasa a la izquierda y la siguiente lección y
    // Practicar, a la derecha.
    expect(left()).toContainElement(bonusCard());
    expect(right()).toContainElement(nextLesson());
    expect(right()).toContainElement(practice());
    // En el celular y en tablet el bonus sigue justo después de la racha.
    expect(bonusCard()).toHaveClass('order-2');
  });

  it('día cumplido sin bonus otorgado: la línea de metas sin "conseguido"', async () => {
    withDashboard({
      game: { studiedToday: true },
      today: upToDate,
      dailyGoals: allDone,
      dailyBonus: { points: 30, awarded: false },
    });
    renderAt();

    await greeting();
    const card = todayCard();
    const goals = within(card).getByRole('region', { name: 'Metas de hoy · 3 de 3' });
    expect(goals).not.toHaveTextContent('conseguido');
    expect(within(card).queryByRole('progressbar')).not.toBeInTheDocument();
    expect(left()).toContainElement(bonusCard());
  });

  it('metas cumplidas con repasos pendientes: línea de metas, botón principal y el reparto del día cumplido', async () => {
    withDashboard({
      game: { studiedToday: true },
      today: { dueReviews: 4, newWordsAvailable: 0 },
      dailyGoals: allDone,
      dailyBonus: { points: 30, awarded: true },
    });
    renderAt();

    await greeting();
    const card = todayCard();
    expect(within(card).getByRole('region', { name: 'Metas de hoy · 3 de 3' })).toHaveTextContent(
      '+30',
    );
    expect(within(card).getByRole('button', { name: 'Estudiar ahora' })).toBeInTheDocument();
    expect(left()).toContainElement(bonusCard());
    expect(right()).toContainElement(nextLesson());
  });

  it('en B2 el día cumplido ofrece solo "Aprender más palabras"', async () => {
    withDashboard({
      user: { cefrLevel: 'B2' },
      game: { studiedToday: true },
      today: upToDate,
      dailyGoals: allDone,
    });
    renderAt();

    await greeting();
    const card = todayCard();
    expect(within(card).getByRole('button', { name: 'Aprender más palabras' })).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: /Sesión reto/ })).not.toBeInTheDocument();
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
    // Compacto: sin la nota larga, y la sesión reto en la misma fila.
    expect(within(region).queryByText(/Estas palabras son extra/)).not.toBeInTheDocument();
    expect(
      within(region).getByRole('button', { name: 'Sesión reto (5 palabras de B2)' }),
    ).toBeInTheDocument();
    await openTopics(user, region);
    const picker = await within(region).findByRole('group', { name: 'Elige un tema' });
    await user.click(within(picker).getByRole('button', { name: /^Reuniones/ }));
    await user.click(within(region).getByRole('button', { name: 'Aprender más palabras' }));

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
    await openTopics(user, region);
    const picker = await within(region).findByRole('group', { name: 'Elige un tema' });
    await user.click(within(picker).getByRole('button', { name: /^Viajes/ }));
    await user.click(within(region).getByRole('button', { name: 'Aprender más palabras' }));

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
      within(card).queryByRole('button', { name: 'Aprender más palabras' }),
    ).not.toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Mi vocabulario' })).toBeInTheDocument();
  });

  it('con cosas por estudiar no ofrece la sesión extra', async () => {
    renderAt();

    await greeting();
    expect(within(todayCard()).getByRole('button', { name: KEEP })).toBeInTheDocument();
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
      within(card).queryByRole('button', { name: 'Aprender más palabras' }),
    ).not.toBeInTheDocument();
  });

  it('nivel agotado con repasos pendientes: deja estudiar y avisa debajo', async () => {
    withDashboard({ today: { dueReviews: 4, newWordsAvailable: 0, levelExhausted: true } });
    renderAt();

    await greeting();
    const card = todayCard();
    expect(within(card).getByRole('button', { name: KEEP })).toBeInTheDocument();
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
    const practice = screen.getByRole('navigation', { name: 'Practicar' });
    expect(within(practice).getByRole('link', { name: /^Historias/ })).toHaveTextContent(
      /La excursión a la montaña · \S* ?Reto/,
    );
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
    const practice = screen.getByRole('navigation', { name: 'Practicar' });
    expect(within(practice).getByRole('link', { name: /^Diálogos/ })).toHaveTextContent(
      /La entrevista de trabajo · \S* ?Reto/,
    );
  });
});
