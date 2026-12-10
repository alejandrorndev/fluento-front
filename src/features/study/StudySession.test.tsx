import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createStudyApi, SESSION_ID } from '@/test/fixtures/study';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { StudySessionPage } from './StudySessionPage';
import { StudyStartPage } from './StudyStartPage';

const studyRoutes = [
  { path: '/study', element: <StudyStartPage /> },
  { path: '/study/:sessionId', element: <StudySessionPage /> },
  { path: '/vocabulary', element: <h1>Mi vocabulario</h1> },
];

const renderAt = (route: string) => renderWithProviders(null, { route, routes: studyRoutes });

/** Monta la API simulada y cuenta los GET de la sesión (no debería volver a pedirse tras responder). */
function setupApi() {
  const api = createStudyApi();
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

    await user.click(screen.getByRole('button', { name: 'Empezar sesión' }));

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
    // Totales del usuario tras la respuesta (420 de partida + 10).
    expect(within(result).getByText(/Tu total/)).toHaveTextContent(
      'Tu total: 430 ⭐puntos · Nivel 3',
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
    // 20 de las respuestas + 30 de la primera sesión del día.
    expect(screen.getByText('Puntos').nextSibling).toHaveTextContent('50');
    expect(screen.getByText(/primera sesión del día/)).toHaveTextContent('+30');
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
  });

  it('una sesión completada muestra el resumen; "Otra sesión" avisa si ya está al día', async () => {
    const { api } = setupApi();
    api.answerInOrder([true, false, true, true]);
    api.complete();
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
    expect(screen.getByText('Puntos').nextSibling).toHaveTextContent('55');
    expect(
      within(screen.getByRole('list', { name: 'Palabras falladas' })).getByText('agenda'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Otra sesión' }));
    expect(await screen.findByRole('heading', { name: '¡Estás al día!' })).toBeInTheDocument();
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
    expect(screen.getByRole('button', { name: 'Empezar sesión' })).toBeInTheDocument();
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

    await user.click(screen.getByRole('button', { name: 'Empezar sesión' }));

    expect(await screen.findByRole('heading', { name: '¡Estás al día!' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Mi vocabulario' }));
    expect(router.state.location.pathname).toBe('/vocabulary');
  });

  it('si ya había una sesión abierta la retoma', async () => {
    const { api } = setupApi();
    api.answerInOrder([true, true]);
    const user = userEvent.setup();
    renderAt('/study');

    await user.click(screen.getByRole('button', { name: 'Empezar sesión' }));

    expect(await screen.findByRole('textbox', { name: 'Palabra que falta' })).toBeInTheDocument();
    expect(progress()).toHaveTextContent('2 / 3 respondidos');
  });

  it('otro error al empezar muestra el aviso con "Reintentar"', async () => {
    setupApi();
    server.use(http.post(apiUrl('/study-sessions'), networkError, { once: true }));
    const user = userEvent.setup();
    renderAt('/study');

    await user.click(screen.getByRole('button', { name: 'Empezar sesión' }));
    const alert = await screen.findByRole('alert');
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('region', { name: 'Palabra nueva' })).toBeInTheDocument();
  });
});
