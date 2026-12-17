import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { dashboardQueryKey } from '@/features/dashboard/queries';
import { statsQueryKey } from '@/features/gamification/queries';
import { dashboardResolver } from '@/test/fixtures/dashboard';
import {
  CHALLENGE_SESSION_ID,
  createStudyApi,
  EXTRA_SESSION_ID,
  SESSION_ID,
} from '@/test/fixtures/study';
import { fixtureTopics } from '@/test/fixtures/vocabulary';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import {
  installSpeechSynthesisMock,
  uninstallSpeechSynthesisMock,
  type SpeechSynthesisMock,
} from '@/test/speech-mocks';
import { StudySessionPage } from './StudySessionPage';
import { StudyStartPage } from './StudyStartPage';

const mockPlay = jest.fn<void, [string, { combo?: number }?]>();
jest.mock('@/shared/sound', () => ({
  useSound: () => mockPlay,
  playSound: (...args: Parameters<typeof mockPlay>) => mockPlay(...args),
  suppressSounds: () => () => {},
}));

const studyRoutes = [
  { path: '/study', element: <StudyStartPage /> },
  { path: '/study/:sessionId', element: <StudySessionPage /> },
  { path: '/vocabulary', element: <h1>Mi vocabulario</h1> },
];

const renderAt = (route: string) => renderWithProviders(null, { route, routes: studyRoutes });

/** Monta la API simulada y cuenta los GET de la sesión (no debería volver a pedirse tras responder). */
function setupApi(options: Parameters<typeof createStudyApi>[1] = {}) {
  const api = createStudyApi({}, options);
  const gets: string[] = [];
  server.use(...api.handlers);
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'GET' && request.url.includes('/study-sessions/'))
      gets.push(request.url);
  });
  return { api, gets };
}

afterEach(() => server.events.removeAllListeners());

const progress = () => screen.getByRole('region', { name: 'Progreso de la sesión' });
const feedback = () => screen.findByRole('region', { name: 'Corrección' });
const option = (name: RegExp) => screen.getByRole('button', { name });
const networkError = () => HttpResponse.error();

describe('sesión de estudio', () => {
  it('recorre la sesión completa: presentación, aciertos, fallo, reintento y resumen', async () => {
    const { gets } = setupApi();
    const user = userEvent.setup();
    const { router } = renderAt('/study');

    await user.click(await screen.findByRole('button', { name: 'Empezar sesión' }));

    // Palabra nueva: tarjeta de presentación con el foco en "¡Entendido!".
    const presentation = await screen.findByRole('region', { name: 'Palabra nueva' });
    expect(router.state.location.pathname).toBe(`/study/${SESSION_ID}`);
    expect(within(presentation).getByRole('heading', { name: 'postpone' })).toBeInTheDocument();
    expect(within(presentation).getByText('posponer')).toBeInTheDocument();
    expect(within(presentation).getByText('Tuvimos que posponer la reunión.')).toBeInTheDocument();
    expect(progress()).toHaveTextContent('0 / 3 respondidos');
    expect(screen.getByRole('button', { name: '¡Entendido!' })).toHaveFocus();
    await user.keyboard('{Enter}');

    // Opción múltiple: acierto con clic.
    expect(screen.getByRole('region', { name: 'Elige el significado' })).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: /posponer|reunión|puntual|equipaje/ }),
    ).toHaveLength(4);
    await user.click(option(/posponer/));

    let result = await feedback();
    expect(within(result).getByText('¡Correcto!')).toBeInTheDocument();
    expect(within(result).getByText(/\+10/)).toBeInTheDocument();
    expect(within(result).getByText('postpone', { selector: 'mark' })).toBeInTheDocument();
    expect(progress()).toHaveTextContent('1 / 3 respondidos');
    expect(progress()).toHaveTextContent('Puntos: 10');
    expect(progress()).toHaveTextContent('Racha: 1');
    // Totales del usuario tras la respuesta (420 de partida + 10 + 30 de bono diario).
    expect(within(result).getByText(/Tu total/)).toHaveTextContent(
      'Tu total: 460 ⭐puntos · Nivel 3',
    );
    // Primera respuesta del día (corte 5.1): la racha y el bono se avisan ya, no al terminar.
    const toasts = screen.getByRole('region', { name: 'Avisos' });
    expect(within(toasts).getByRole('status')).toHaveTextContent(
      '¡Racha de 5 días! +30 bono diario',
    );
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveFocus();
    await user.keyboard('{Enter}');

    // Repaso de opción múltiple: acierto con la tecla 2, sin tarjeta de presentación.
    expect(screen.queryByRole('region', { name: 'Palabra nueva' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'agenda' })).toBeInTheDocument();
    await user.keyboard('2');
    result = await feedback();
    expect(within(result).getByText('¡Correcto!')).toBeInTheDocument();
    expect(progress()).toHaveTextContent('Puntos: 20');
    await user.keyboard('{Enter}');

    // Escritura: fallo con Enter; aparece el reintento al final.
    expect(screen.getByText('fecha límite')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Palabra que falta' })).toHaveFocus();
    await user.keyboard('dedline{Enter}');
    result = await feedback();
    expect(within(result).getByText('¡Casi!')).toBeInTheDocument();
    expect(within(result).getByText(/Respuesta correcta/)).toHaveTextContent(
      'Respuesta correcta: deadline',
    );
    expect(within(result).getByText('dedline')).toBeInTheDocument();
    expect(within(result).getByText('La fecha límite es el viernes.')).toBeInTheDocument();
    expect(progress()).toHaveTextContent('3 / 4 respondidos');
    expect(progress()).toHaveTextContent('Racha: 0');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    // Reintento: etiqueta "Repaso", no suma puntos y es el último.
    expect(screen.getByText('Repaso')).toBeInTheDocument();
    expect(screen.getByText('Este repaso no suma puntos.')).toBeInTheDocument();
    await user.keyboard('  Deadline {Enter}');
    result = await feedback();
    expect(within(result).getByText('¡Correcto!')).toBeInTheDocument();
    expect(within(result).queryByText(/\+\d+/)).not.toBeInTheDocument();
    expect(progress()).toHaveTextContent('4 / 4 respondidos');
    expect(progress()).toHaveTextContent('Puntos: 20');
    expect(screen.queryByRole('button', { name: 'Continuar' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Terminar sesión' }));

    expect(await screen.findByRole('heading', { name: '¡Sesión completada!' })).toBeInTheDocument();
    // Solo los 20 de las respuestas: el bono diario ya llegó con la primera respuesta.
    expect(screen.getByText('Puntos ganados').nextSibling).toHaveTextContent('20');
    expect(screen.queryByText(/primera sesión del día/)).not.toBeInTheDocument();
    expect(screen.getByText('5 días seguidos')).toBeInTheDocument();
    expect(screen.getByText('Aciertos').nextSibling).toHaveTextContent('2');
    expect(screen.getByText('Fallos').nextSibling).toHaveTextContent('1');
    expect(screen.getByText('Palabras nuevas').nextSibling).toHaveTextContent('1');
    const missed = screen.getByRole('list', { name: 'Palabras falladas' });
    expect(within(missed).getByText('deadline')).toBeInTheDocument();
    expect(within(missed).getByText('fecha límite')).toBeInTheDocument();

    // La sesión vive en la caché: nunca se volvió a pedir.
    expect(gets).toHaveLength(0);
  });

  it('las teclas 1–4 responden y se ignoran mientras se escribe', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt(`/study/${SESSION_ID}`);

    await user.click(await screen.findByRole('button', { name: '¡Entendido!' }));
    await user.keyboard('4');

    const result = await feedback();
    expect(within(result).getByText('¡Casi!')).toBeInTheDocument();
    expect(within(result).getByText('equipaje', { selector: 'span' })).toBeInTheDocument();
    expect(progress()).toHaveTextContent('1 / 4 respondidos');

    await user.keyboard('{Enter}');
    await user.keyboard('2');
    await user.keyboard('{Enter}');

    // En el campo de texto los números se escriben, no eligen opciones.
    const input = await screen.findByRole('textbox', { name: 'Palabra que falta' });
    await user.keyboard('123');
    expect(input).toHaveValue('123');
  });

  it('si falla el envío conserva la opción elegida y "Reintentar" la vuelve a enviar', async () => {
    setupApi();
    server.use(http.post(apiUrl('/study-sessions/:id/answers'), networkError, { once: true }));
    const user = userEvent.setup();
    renderAt(`/study/${SESSION_ID}`);

    await user.click(await screen.findByRole('button', { name: '¡Entendido!' }));
    await user.click(option(/posponer/));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudo conectar con el servidor.');
    expect(option(/posponer/)).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));

    expect(within(await feedback()).getByText('¡Correcto!')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('si falla el envío conserva lo escrito', async () => {
    const { api } = setupApi();
    api.answerInOrder([true, true]);
    server.use(http.post(apiUrl('/study-sessions/:id/answers'), networkError, { once: true }));
    const user = userEvent.setup();
    renderAt(`/study/${SESSION_ID}`);

    const input = await screen.findByRole('textbox', { name: 'Palabra que falta' });
    await user.type(input, 'deadline{Enter}');

    const alert = await screen.findByRole('alert');
    expect(input).toHaveValue('deadline');

    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));
    expect(within(await feedback()).getByText('¡Correcto!')).toBeInTheDocument();
  });

  it('una palabra propia sin ejemplo pide escribirla a partir del significado, sin frase', async () => {
    const { api } = setupApi({ writeWithoutExample: true });
    api.answerInOrder([true, true]);
    const user = userEvent.setup();
    renderAt(`/study/${SESSION_ID}`);

    const input = await screen.findByRole('textbox', { name: 'Palabra en inglés' });
    const card = screen.getByRole('region', { name: 'Escribe la palabra' });
    expect(within(card).getByText('Escribe en inglés: fecha límite')).toBeInTheDocument();
    expect(within(card).queryByText('Completa la frase')).not.toBeInTheDocument();
    expect(within(card).queryByText('(hueco)')).not.toBeInTheDocument();
    expect(input).toHaveFocus();

    await user.type(input, 'deadline{Enter}');
    expect(within(await feedback()).getByText('¡Correcto!')).toBeInTheDocument();
  });

  it('con EXERCISE_ALREADY_ANSWERED recarga la sesión y sigue desde el estado del servidor', async () => {
    const { api, gets } = setupApi();
    const user = userEvent.setup();
    renderAt(`/study/${SESSION_ID}`);

    await user.click(await screen.findByRole('button', { name: '¡Entendido!' }));
    // Otra pestaña respondió bien este ejercicio mientras tanto.
    api.answer('ex-1', 'opt-1a');
    await user.click(option(/reunión/));

    const result = await feedback();
    expect(within(result).getByText('¡Correcto!')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(progress()).toHaveTextContent('1 / 3 respondidos');
    expect(gets).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByRole('heading', { name: 'agenda' })).toBeInTheDocument();
  });

  it('retoma una sesión a medias en el primer ejercicio sin responder', async () => {
    const { api } = setupApi();
    api.answerInOrder([true]);
    renderAt(`/study/${SESSION_ID}`);

    expect(await screen.findByRole('heading', { name: 'agenda' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Palabra nueva' })).not.toBeInTheDocument();
    expect(progress()).toHaveTextContent('1 / 3 respondidos');
    expect(progress()).toHaveTextContent('Puntos: 10');
  });

  it('con todo respondido pero sin cerrar ofrece "Terminar sesión"', async () => {
    const { api } = setupApi();
    api.answerInOrder([true, true, true]);
    const user = userEvent.setup();
    renderAt(`/study/${SESSION_ID}`);

    const finish = await screen.findByRole('button', { name: 'Terminar sesión' });
    expect(finish).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('heading', { name: '¡Sesión completada!' })).toBeInTheDocument();
    expect(screen.getByText('¡No fallaste ninguna palabra!')).toBeInTheDocument();
    // Sin fallos: el resumen suena con `perfect`.
    expect(mockPlay.mock.calls).toEqual([['perfect']]);
  });

  it('una sesión completada muestra el resumen; sin palabras por ver, "Aprender 10 palabras más" lo celebra', async () => {
    const { api } = setupApi();
    api.answerInOrder([true, false, true, true]);
    api.complete();
    // El panel aún no sabe que no quedan palabras: lo dice el back al pedir la sesión extra.
    server.use(
      http.post(apiUrl('/study-sessions'), () =>
        HttpResponse.json(
          { statusCode: 409, code: 'NOTHING_TO_STUDY', message: 'Ya estás al día.' },
          { status: 409 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderAt(`/study/${SESSION_ID}`);

    expect(await screen.findByRole('heading', { name: '¡Sesión completada!' })).toBeInTheDocument();
    expect(screen.getByText('Puntos ganados').nextSibling).toHaveTextContent('25');
    expect(
      within(screen.getByRole('list', { name: 'Palabras falladas' })).getByText('agenda'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Aprender 10 palabras más' }));
    expect(await screen.findByText('¡Aprendiste todas las palabras!')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mi vocabulario' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Aprender 10 palabras más' }),
    ).not.toBeInTheDocument();
  });

  it.each([
    ['SESSION_NOT_FOUND', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'],
    ['un id que no es UUID (400)', 'no-existe'],
  ])('con %s muestra un aviso y enlaza a /study', async (_case, id) => {
    setupApi();
    const user = userEvent.setup();
    const { router } = renderAt(`/study/${id}`);

    expect(await screen.findByText('No encontramos esta sesión')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Ir a Estudiar' }));

    expect(router.state.location.pathname).toBe('/study');
    expect(await screen.findByRole('button', { name: 'Empezar sesión' })).toBeInTheDocument();
  });

  it('si falla la carga muestra el error y reintenta', async () => {
    setupApi();
    server.use(http.get(apiUrl('/study-sessions/:id'), networkError, { once: true }));
    const user = userEvent.setup();
    renderAt(`/study/${SESSION_ID}`);

    const alert = await screen.findByRole('alert');
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('region', { name: 'Palabra nueva' })).toBeInTheDocument();
  });
});

describe('sonidos de la sesión', () => {
  it('suena al ver cada corrección (combo de la sesión) y `complete` al resumen con fallos', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt(`/study/${SESSION_ID}`);

    // La tarjeta de presentación no suena.
    await user.click(await screen.findByRole('button', { name: '¡Entendido!' }));
    expect(mockPlay).not.toHaveBeenCalled();

    await user.click(option(/posponer/));
    await feedback();
    expect(mockPlay).toHaveBeenLastCalledWith('correct', { combo: 1 });
    await user.keyboard('{Enter}');

    await user.keyboard('2');
    await feedback();
    expect(mockPlay).toHaveBeenLastCalledWith('correct', { combo: 2 });
    await user.keyboard('{Enter}');

    await user.keyboard('dedline{Enter}');
    await feedback();
    expect(mockPlay).toHaveBeenLastCalledWith('incorrect');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    // El repaso acierta, pero el fallo reinició el combo del servidor.
    await user.keyboard('deadline{Enter}');
    await feedback();
    expect(mockPlay).toHaveBeenLastCalledWith('correct', { combo: 0 });

    await user.click(screen.getByRole('button', { name: 'Terminar sesión' }));
    expect(await screen.findByRole('heading', { name: '¡Sesión completada!' })).toBeInTheDocument();
    expect(mockPlay).toHaveBeenLastCalledWith('complete');
    // Una vez por corrección y una al final: sin repeticiones por re-render.
    expect(mockPlay).toHaveBeenCalledTimes(5);
  });

  it('una sesión ya completada al recargar no vuelve a sonar', async () => {
    const { api } = setupApi();
    api.answerInOrder([true, true, true]);
    api.complete();
    renderAt(`/study/${SESSION_ID}`);

    expect(await screen.findByRole('heading', { name: '¡Sesión completada!' })).toBeInTheDocument();
    expect(mockPlay).not.toHaveBeenCalled();
  });
});

describe('inicio de estudio', () => {
  it('con NOTHING_TO_STUDY muestra "¡Estás al día!" con enlace a "Mi vocabulario"', async () => {
    server.use(
      http.post(apiUrl('/study-sessions'), () =>
        HttpResponse.json(
          { statusCode: 409, code: 'NOTHING_TO_STUDY', message: 'Ya estás al día.' },
          { status: 409 },
        ),
      ),
    );
    const user = userEvent.setup();
    const { router } = renderAt('/study');

    await user.click(await screen.findByRole('button', { name: 'Empezar sesión' }));

    expect(await screen.findByRole('heading', { name: '¡Estás al día!' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Mi vocabulario' }));
    expect(router.state.location.pathname).toBe('/vocabulary');
  });

  it('al día ofrece una sesión extra que se pide con mode: "extra"', async () => {
    // La sesión del día ya se creó y se completó: el cupo diario está agotado.
    const api = createStudyApi({}, { openSessionTopicId: null });
    server.use(...api.handlers);
    api.answerInOrder([true, true, true]);
    api.complete();
    const user = userEvent.setup();
    const { router } = renderAt('/study');

    await user.click(await screen.findByRole('button', { name: 'Empezar sesión' }));
    expect(await screen.findByRole('heading', { name: '¡Estás al día!' })).toBeInTheDocument();
    const region = screen.getByRole('region', { name: '¿Quieres seguir? Aprende 10 palabras más' });
    await user.click(within(region).getByRole('button', { name: 'Aprender 10 palabras más' }));

    expect(await screen.findByRole('region', { name: 'Palabra nueva' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/study/${EXTRA_SESSION_ID}`);
    expect(api.startRequests).toEqual([{}, { mode: 'extra' }]);
  });

  it('al día y sin palabras nunca vistas lo celebra en lugar de ofrecer más', async () => {
    const api = createStudyApi({}, { openSessionTopicId: null, unseenWords: 0 });
    server.use(...api.handlers);
    api.answerInOrder([true, true, true]);
    api.complete();
    const user = userEvent.setup();
    renderAt('/study');

    await user.click(await screen.findByRole('button', { name: 'Empezar sesión' }));
    expect(await screen.findByText('¡Aprendiste todas las palabras!')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Aprender 10 palabras más' }),
    ).not.toBeInTheDocument();
  });

  it('si ya había una sesión abierta la retoma', async () => {
    const { api } = setupApi();
    api.answerInOrder([true, true]);
    const user = userEvent.setup();
    renderAt('/study');

    await user.click(await screen.findByRole('button', { name: 'Empezar sesión' }));

    expect(await screen.findByRole('textbox', { name: 'Palabra que falta' })).toBeInTheDocument();
    expect(progress()).toHaveTextContent('2 / 3 respondidos');
  });

  it('otro error al empezar muestra el aviso con "Reintentar"', async () => {
    setupApi();
    server.use(http.post(apiUrl('/study-sessions'), networkError, { once: true }));
    const user = userEvent.setup();
    renderAt('/study');

    await user.click(await screen.findByRole('button', { name: 'Empezar sesión' }));
    const alert = await screen.findByRole('alert');
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('region', { name: 'Palabra nueva' })).toBeInTheDocument();
  });
});

describe('tema de la sesión', () => {
  const meetingsId = fixtureTopics.find((topic) => topic.slug === 'meetings')!.id;
  const travelId = fixtureTopics.find((topic) => topic.slug === 'travel')!.id;

  async function chooseTopic(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
    const picker = await screen.findByRole('group', { name: 'Elige un tema' });
    await user.click(within(picker).getByRole('button', { name }));
  }

  it('en /study el tema elegido se envía como topicId', async () => {
    const { api } = setupApi();
    const user = userEvent.setup();
    renderAt('/study');

    await chooseTopic(user, /^Reuniones/);
    await user.click(await screen.findByRole('button', { name: 'Empezar sesión' }));

    await screen.findByRole('region', { name: 'Palabra nueva' });
    expect(api.startRequests).toEqual([{ topicId: meetingsId }]);
    expect(api.session.topicId).toBe(meetingsId);
    expect(screen.queryByText(/Tenías una sesión a medias/)).not.toBeInTheDocument();
  });

  it('si se retoma una sesión abierta de otro tema lo avisa hasta la primera respuesta', async () => {
    const api = createStudyApi({}, { openSessionTopicId: travelId });
    server.use(...api.handlers);
    const user = userEvent.setup();
    renderAt('/study');

    await chooseTopic(user, /^Reuniones/);
    await user.click(await screen.findByRole('button', { name: 'Empezar sesión' }));

    const notice = await screen.findByText(/Tenías una sesión a medias/);
    expect(notice.closest('[role="status"]')).toHaveTextContent(
      'Tenías una sesión a medias, así que la retomamos. El tema que elegiste se usará en tu próxima sesión.',
    );
    expect(api.startRequests).toEqual([{ topicId: meetingsId }]);

    await user.click(screen.getByRole('button', { name: '¡Entendido!' }));
    await user.click(option(/posponer/));
    await feedback();
    expect(screen.queryByText(/Tenías una sesión a medias/)).not.toBeInTheDocument();
  });

  it('retomar la sesión abierta del mismo tema no avisa', async () => {
    const api = createStudyApi({}, { openSessionTopicId: meetingsId });
    server.use(...api.handlers);
    const user = userEvent.setup();
    renderAt('/study');

    await chooseTopic(user, /^Reuniones/);
    await user.click(await screen.findByRole('button', { name: 'Empezar sesión' }));

    await screen.findByRole('region', { name: 'Palabra nueva' });
    expect(screen.queryByText(/Tenías una sesión a medias/)).not.toBeInTheDocument();
  });

  it('con NOTHING_TO_STUDY en un tema lo dice junto al selector y deja elegir otro', async () => {
    server.use(
      http.post(apiUrl('/study-sessions'), () =>
        HttpResponse.json(
          { statusCode: 409, code: 'NOTHING_TO_STUDY', message: 'Ya estás al día.' },
          { status: 409 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderAt('/study');

    await chooseTopic(user, /^Viajes/);
    await user.click(await screen.findByRole('button', { name: 'Empezar sesión' }));

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('En «Viajes» no te quedan palabras nuevas por hoy');
    expect(screen.queryByRole('heading', { name: '¡Estás al día!' })).not.toBeInTheDocument();

    await chooseTopic(user, /^Reuniones/);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('invalidación tras estudiar', () => {
  const seedCache = (queryClient: ReturnType<typeof renderAt>['queryClient']) => {
    queryClient.setQueryData(dashboardQueryKey, { cached: true });
    queryClient.setQueryData(statsQueryKey, { cached: true });
  };
  const invalidated = (queryClient: ReturnType<typeof renderAt>['queryClient']) => ({
    dashboard: queryClient.getQueryState(dashboardQueryKey)?.isInvalidated,
    stats: queryClient.getQueryState(statsQueryKey)?.isInvalidated,
  });

  it('responder marca como viejos el panel y las estadísticas', async () => {
    setupApi();
    const user = userEvent.setup();
    const { queryClient } = renderAt(`/study/${SESSION_ID}`);
    seedCache(queryClient);

    await user.click(await screen.findByRole('button', { name: '¡Entendido!' }));
    expect(invalidated(queryClient)).toEqual({ dashboard: false, stats: false });
    await user.click(option(/posponer/));
    await feedback();

    expect(invalidated(queryClient)).toEqual({ dashboard: true, stats: true });
  });

  it('completar la sesión marca como viejos el panel y las estadísticas', async () => {
    const { api } = setupApi();
    api.answerInOrder([true, true, true]);
    const user = userEvent.setup();
    const { queryClient } = renderAt(`/study/${SESSION_ID}`);
    seedCache(queryClient);

    await user.click(await screen.findByRole('button', { name: 'Terminar sesión' }));
    await screen.findByRole('heading', { name: '¡Sesión completada!' });

    // Los dos están en pantalla (barra de nivel y palabras nunca vistas): se vuelven a pedir.
    await waitFor(() =>
      expect(queryClient.getQueryData(statsQueryKey)).not.toEqual({ cached: true }),
    );
    await waitFor(() =>
      expect(queryClient.getQueryData(dashboardQueryKey)).not.toEqual({ cached: true }),
    );
  });
});

describe('🔊 en la sesión de estudio', () => {
  let tts: SpeechSynthesisMock;
  beforeEach(() => {
    localStorage.clear();
    tts = installSpeechSynthesisMock();
  });
  afterEach(() => uninstallSpeechSynthesisMock());

  const speakButtons = () => screen.queryAllByRole('button', { name: /^Escuchar/ });

  it('dice el término y el ejemplo; en Escribir solo aparece después de responder', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt(`/study/${SESSION_ID}`);

    // Presentación: el término y su ejemplo.
    const presentation = await screen.findByRole('region', { name: 'Palabra nueva' });
    await user.click(within(presentation).getByRole('button', { name: 'Escuchar: postpone' }));
    expect(tts.current?.text).toBe('postpone');
    await user.click(
      within(presentation).getByRole('button', {
        name: 'Escuchar: We had to postpone the meeting.',
      }),
    );
    expect(tts.current?.text).toBe('We had to postpone the meeting.');
    await user.click(screen.getByRole('button', { name: '¡Entendido!' }));

    // Opción múltiple: el término está a la vista y se responde en español; oírlo no responde.
    const choice = screen.getByRole('region', { name: 'Elige el significado' });
    await user.click(within(choice).getByRole('button', { name: 'Escuchar: postpone' }));
    expect(tts.current?.text).toBe('postpone');
    expect(screen.queryByRole('region', { name: 'Corrección' })).not.toBeInTheDocument();
    await user.click(option(/posponer/));
    await feedback();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    // Con el foco en el 🔊, las teclas 1–4 siguen respondiendo.
    await user.click(screen.getByRole('button', { name: 'Escuchar: agenda' }));
    await user.keyboard('2');
    await feedback();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    // Escribir: la respuesta es el término en inglés; no hay 🔊 hasta responder.
    expect(screen.getByRole('textbox', { name: 'Palabra que falta' })).toBeInTheDocument();
    expect(speakButtons()).toHaveLength(0);
    await user.keyboard('dedline{Enter}');
    const result = await feedback();
    await user.click(within(result).getByRole('button', { name: 'Escuchar: deadline' }));
    expect(tts.current?.text).toBe('deadline');
    expect(
      within(result).getByRole('button', { name: 'Escuchar: The deadline is on Friday.' }),
    ).toBeInTheDocument();
  });
});

describe('pista tras varios fallos', () => {
  const tip = () => screen.queryByRole('note', { name: 'Pista' });

  it('sin pista con menos de 3 fallos; desde el 3.º fallo, el ejercicio siguiente la muestra', async () => {
    const { api } = setupApi();
    // Dos fallos ya guardados (al retomar, cuentan).
    api.answerInOrder([false, false]);
    const user = userEvent.setup();
    renderAt(`/study/${SESSION_ID}`);

    // Escritura con 2 fallos: aún sin pista.
    expect(await screen.findByRole('textbox', { name: 'Palabra que falta' })).toBeInTheDocument();
    expect(tip()).not.toBeInTheDocument();
    await user.keyboard('wrong{Enter}');
    await feedback();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    // 3.er fallo: el reintento de "postpone" ya trae la pista antes de responder.
    const note = await screen.findByRole('note', { name: 'Pista' });
    expect(note).toHaveTextContent('Empieza por «p» y tiene 8 letras.');
    expect(note).toHaveTextContent('Ejemplo: Tuvimos que posponer la reunión.');

    // Usar la pista no cambia los puntos.
    await user.keyboard('postpone{Enter}');
    expect(within(await feedback()).getByText('¡Correcto!')).toBeInTheDocument();
    expect(progress()).toHaveTextContent('Puntos: 0');
  });

  it('al retomar una sesión con 3 fallos ya registrados la pista sale desde el primer ejercicio', async () => {
    const { api } = setupApi();
    api.answerInOrder([false, false, false]);
    renderAt(`/study/${SESSION_ID}`);

    expect(await screen.findByRole('note', { name: 'Pista' })).toHaveTextContent(
      'Empieza por «p» y tiene 8 letras.',
    );
  });

  it('una palabra con needsHint muestra la pista sin fallos: tacha dos opciones que no se pueden elegir', async () => {
    const { api } = setupApi({ needsHintExerciseIds: ['ex-2'] });
    api.answerInOrder([true]);
    const user = userEvent.setup();
    renderAt(`/study/${SESSION_ID}`);

    expect(await screen.findByRole('heading', { name: 'agenda' })).toBeInTheDocument();
    expect(tip()).toHaveTextContent('Quitamos dos opciones que no son.');

    const discarded = screen
      .getAllByRole('button', { name: /descartada/ })
      .map((button) => button.textContent);
    expect(discarded).toEqual(['3despertarse (descartada)', '4brevemente (descartada)']);
    expect(option(/despertarse/)).toHaveAttribute('aria-disabled', 'true');
    expect(option(/orden del día/)).not.toHaveAttribute('aria-disabled');
    expect(option(/equipaje/)).not.toHaveAttribute('aria-disabled');

    // Ni el clic ni la tecla eligen una opción descartada.
    await user.click(option(/despertarse/));
    await user.keyboard('4');
    expect(screen.queryByRole('region', { name: 'Corrección' })).not.toBeInTheDocument();
    expect(api.session.exercises[1].answered).toBe(false);

    await user.keyboard('2');
    expect(within(await feedback()).getByText('¡Correcto!')).toBeInTheDocument();
  });

  it('el ejercicio sin needsHint y sin fallos no muestra pista', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt(`/study/${SESSION_ID}`);

    await user.click(await screen.findByRole('button', { name: '¡Entendido!' }));
    expect(screen.getByRole('region', { name: 'Elige el significado' })).toBeInTheDocument();
    expect(tip()).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /descartada/ })).not.toBeInTheDocument();
  });

  it('sin hint en el ejercicio no muestra nada aunque haya fallos', async () => {
    const { api } = setupApi();
    api.answerInOrder([false, false, false]);
    server.use(
      http.get(apiUrl('/study-sessions/:id'), () =>
        HttpResponse.json({
          ...api.session,
          exercises: api.session.exercises.map((exercise) => ({ ...exercise, hint: null })),
        }),
      ),
    );
    renderAt(`/study/${SESSION_ID}`);

    expect(await screen.findByRole('textbox', { name: 'Palabra que falta' })).toBeInTheDocument();
    expect(tip()).not.toBeInTheDocument();
  });

  it('las pistas de choice del fixture descartan dos opciones y nunca la correcta', () => {
    const { session } = createStudyApi();
    const correctText: Record<string, string> = { 'ex-1': 'posponer', 'ex-2': 'orden del día' };
    for (const exercise of session.exercises) {
      if (exercise.type !== 'choice') continue;
      const ids = exercise.hint?.eliminatedOptionIds ?? [];
      expect(ids).toHaveLength(2);
      const texts = exercise.options.filter((item) => ids.includes(item.id)).map((o) => o.text);
      expect(texts).toHaveLength(2);
      expect(texts).not.toContain(correctText[exercise.exerciseId]);
    }
  });
});

describe('fase 7: sesión reto y motivos de NOTHING_TO_STUDY', () => {
  const challengeButton = () =>
    screen.findByRole('button', { name: 'Sesión reto (5 palabras de B2)' });

  /** Sesión del día ya completada en el "servidor": el siguiente inicio no tiene nada. */
  function setupDone(options: Parameters<typeof createStudyApi>[1] = {}) {
    const api = createStudyApi({}, { openSessionTopicId: null, ...options });
    server.use(...api.handlers);
    api.answerInOrder([true, true, true]);
    api.complete();
    return api;
  }

  it('en /study ofrece la sesión reto del nivel siguiente y la pide con mode: "challenge"', async () => {
    const { api } = setupApi();
    const user = userEvent.setup();
    const { router } = renderAt('/study');

    expect(
      await screen.findByText(
        'Palabras del siguiente nivel de inglés (B2). No cuentan en tu cupo de hoy.',
      ),
    ).toBeInTheDocument();
    await user.click(await challengeButton());

    expect(await screen.findByRole('region', { name: 'Palabra nueva' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/study/${CHALLENGE_SESSION_ID}`);
    expect(api.startRequests).toEqual([{ mode: 'challenge' }]);
  });

  it('sin palabras de reto (no-challenge) lo dice con un mensaje amable', async () => {
    setupApi({ challengeWords: false });
    const user = userEvent.setup();
    renderAt('/study');

    await user.click(await challengeButton());

    expect(await screen.findByRole('status')).toHaveTextContent(
      'No hay más palabras de reto por ahora.',
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('challenge-limit: ya practicó las palabras reto de hoy y lo invita a volver mañana', async () => {
    setupApi({ challengeDone: true });
    const user = userEvent.setup();
    renderAt('/study');

    await user.click(await challengeButton());

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Ya practicaste las palabras reto de hoy. Vuelve mañana.',
    );
    expect(screen.queryByRole('button', { name: /Sesión reto/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('en B2 no hay nivel siguiente: no ofrece la sesión reto', async () => {
    setupApi();
    server.use(http.get(apiUrl('/dashboard'), dashboardResolver({ user: { cefrLevel: 'B2' } })));
    renderAt('/study');

    expect(await screen.findByRole('button', { name: 'Empezar sesión' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sesión reto/ })).not.toBeInTheDocument();
  });

  it('up-to-date: "¡Estás al día!" con la sesión extra y la sesión reto', async () => {
    setupDone();
    const user = userEvent.setup();
    renderAt('/study');

    await user.click(await screen.findByRole('button', { name: 'Empezar sesión' }));

    expect(await screen.findByRole('heading', { name: '¡Estás al día!' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aprender 10 palabras más' })).toBeInTheDocument();
    expect(await challengeButton()).toBeInTheDocument();
  });

  it('level-exhausted: avisa que vio todas las palabras de su nivel y ofrece el reto', async () => {
    const api = setupDone({ levelExhausted: true });
    const user = userEvent.setup();
    renderAt('/study');

    await user.click(await screen.findByRole('button', { name: 'Empezar sesión' }));

    expect(
      await screen.findByText(
        'Ya viste todas las palabras de tu nivel de inglés: repasa para consolidar, prueba una sesión reto o sube de nivel.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Aprender 10 palabras más' }),
    ).not.toBeInTheDocument();
    await user.click(await challengeButton());
    expect(await screen.findByRole('region', { name: 'Palabra nueva' })).toBeInTheDocument();
    expect(api.startRequests).toEqual([{}, { mode: 'challenge' }]);
  });

  it('extra-limit: "Ya hiciste tu extra de hoy; vuelve mañana"', async () => {
    setupDone({ extraDone: true });
    const user = userEvent.setup();
    renderAt('/study');

    await user.click(await screen.findByRole('button', { name: 'Empezar sesión' }));
    const region = await screen.findByRole('region', {
      name: '¿Quieres seguir? Aprende 10 palabras más',
    });
    await user.click(within(region).getByRole('button', { name: 'Aprender 10 palabras más' }));

    expect(
      await screen.findByText('Ya hiciste tu extra de hoy; vuelve mañana.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Aprender 10 palabras más' }),
    ).not.toBeInTheDocument();
  });

  it('un NOTHING_TO_STUDY sin motivo (back anterior) cuenta como up-to-date', async () => {
    server.use(
      http.post(apiUrl('/study-sessions'), () =>
        HttpResponse.json(
          { statusCode: 409, code: 'NOTHING_TO_STUDY', message: 'Ya estás al día.' },
          { status: 409 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderAt('/study');

    await user.click(await screen.findByRole('button', { name: 'Empezar sesión' }));

    expect(await screen.findByRole('heading', { name: '¡Estás al día!' })).toBeInTheDocument();
    expect(
      screen.getByText('No tienes repasos pendientes ni palabras nuevas por hoy.'),
    ).toBeInTheDocument();
  });
});
