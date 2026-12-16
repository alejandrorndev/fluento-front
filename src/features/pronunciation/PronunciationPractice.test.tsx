import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { routes } from '@/app/routes';
import { PRIVACY_NOTICE_KEY } from '@/shared/speech/MicButton';
import { achievement } from '@/test/fixtures/achievements';
import { dashboardResolver, defaultDashboardPronunciation } from '@/test/fixtures/dashboard';
import { createPronunciationApi, PRONUNCIATION_SESSION_ID } from '@/test/fixtures/pronunciation';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import {
  installSpeechRecognition,
  installSpeechSynthesisMock,
  uninstallSpeechRecognition,
  uninstallSpeechSynthesisMock,
  type SpeechRecognitionMock,
} from '@/test/speech-mocks';

const mockPlay = jest.fn<void, [name: string, options?: { combo?: number }]>();
jest.mock('@/shared/sound', () => ({
  useSound: () => mockPlay,
  suppressSounds: () => () => {},
}));

const renderAt = (route: string) => renderWithProviders(null, { route, routes });

/** Navegar a la sesión recién creada puede tardar más de 1 s con la máquina cargada. */
const slow = { timeout: 5000 };

function setupApi(options: Parameters<typeof createPronunciationApi>[0] = {}) {
  const api = createPronunciationApi(options);
  server.use(...api.handlers);
  return api;
}

const result = () => screen.findByRole('region', { name: /Excelente|Bien|Inténtalo otra vez/ });

let recognition: SpeechRecognitionMock;

beforeEach(() => {
  localStorage.setItem(PRIVACY_NOTICE_KEY, 'seen');
  recognition = installSpeechRecognition();
});

afterEach(() => {
  uninstallSpeechRecognition();
  localStorage.clear();
});

/** Pulsa el 🎤 (con el nombre dado) y "dice" las alternativas. */
async function say(
  user: ReturnType<typeof userEvent.setup>,
  name: string | RegExp,
  heard: string[],
) {
  await user.click(screen.getByRole('button', { name }));
  recognition.last().say(heard);
}

describe('Pronunciar: práctica', () => {
  it('empieza una sesión, puntúa un intento excelente y pasa al siguiente ítem', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    const { router } = renderAt('/pronunciation');

    await user.click(await screen.findByRole('button', { name: 'Empezar' }));

    expect(await screen.findByRole('heading', { name: 'schedule' }, slow)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/pronunciation/${PRONUNCIATION_SESSION_ID}`);
    expect(screen.getByText('Ítem 1 de 3')).toBeInTheDocument();
    expect(screen.getByText('Palabra')).toBeInTheDocument();
    expect(screen.getByText('horario')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Progreso de la sesión' })).toHaveAttribute(
      'aria-valuetext',
      '0 de 3 ítems hechos',
    );

    await say(user, 'Dilo', ['schedule', 'skedule']);

    const region = await result();
    expect(within(region).getByRole('heading', { name: '¡Excelente!' })).toHaveFocus();
    expect(region).toHaveTextContent('Reconocí 1 de 1 palabra.');
    expect(region).toHaveTextContent('Lo que entendí: schedule');
    expect(within(region).getByText('schedule', { selector: '[data-matched]' })).toHaveAttribute(
      'data-matched',
      'true',
    );
    expect(api.attemptBodies).toEqual([{ itemId: 'pi-1', alternatives: ['schedule', 'skedule'] }]);
    // "Excelente" es un acierto: suena una sola vez al ver el resultado.
    expect(mockPlay).toHaveBeenCalledTimes(1);
    expect(mockPlay).toHaveBeenCalledWith('correct', { combo: 1 });
    expect(
      screen.getByRole('button', { name: 'Intentar de nuevo (quedan 2)' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Saltar (no puedo hablar ahora)' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(screen.getByRole('heading', { name: 'meeting' })).toBeInTheDocument();
    expect(screen.getByText('Ítem 2 de 3')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '¡Excelente!' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dilo' })).toBeInTheDocument();
  });

  it('cada intento suma sus puntos al momento, solo lo que mejora, y avisa la racha', async () => {
    setupApi({ streakOnFirstAttempt: { currentStreak: 5, dailyBonus: 5 } });
    const user = userEvent.setup();
    const { queryClient } = renderAt('/pronunciation');
    await user.click(await screen.findByRole('button', { name: 'Empezar' }));
    await screen.findByRole('heading', { name: 'schedule' }, slow);
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    // 0 de 1 palabras: "retry", sin puntos.
    await say(user, 'Dilo', ['nothing']);
    expect(await result()).not.toHaveTextContent('ganado');
    const toasts = within(screen.getByRole('region', { name: 'Avisos' }));
    expect(await toasts.findByText('¡Racha de 5 días!')).toBeInTheDocument();
    expect(toasts.getByText('+5 bono diario')).toBeInTheDocument();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me', 'stats'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });

    // Mejora a "excelente": gana sus 5 puntos.
    await user.click(screen.getByRole('button', { name: 'Intentar de nuevo (quedan 2)' }));
    recognition.last().say(['schedule']);
    const region = await screen.findByRole('region', { name: /Excelente/ });
    expect(region).toHaveTextContent('+5 puntos ganados');
  });

  it('un resultado "bien" colorea las palabras con su equivalente de texto y "retry" pide repetir', async () => {
    setupApi({ existingSession: true });
    // Ya se trabajaron las dos palabras: se retoma en la frase.
    const user = userEvent.setup();
    renderAt(`/pronunciation/${PRONUNCIATION_SESSION_ID}`);
    await user.click(await screen.findByRole('button', { name: 'Saltar (no puedo hablar ahora)' }));
    await user.click(await screen.findByRole('button', { name: 'Saltar (no puedo hablar ahora)' }));
    expect(await screen.findByRole('heading', { name: 'Nice to meet you, Anna.' })).toBeVisible();
    expect(screen.getByText('Frase')).toBeInTheDocument();

    // 3 de 5 palabras: 0.6, "bien".
    await say(user, 'Dilo', ['nice to meet']);
    let region = await result();
    expect(within(region).getByRole('heading', { name: '¡Bien!' })).toBeInTheDocument();
    expect(region).toHaveTextContent('Reconocí 3 de 5 palabras.');
    const words = region.querySelectorAll('[data-matched]');
    expect([...words].map((word) => word.getAttribute('data-matched'))).toEqual([
      'true',
      'true',
      'true',
      'false',
      'false',
    ]);
    expect(words[0]).toHaveTextContent('Nice (bien)');
    expect(words[4]).toHaveTextContent('Anna. (no la reconocí)');
    expect(words[4]).toHaveClass('text-error');
    // "Bien" (60 % o más) también cuenta como acierto.
    expect(mockPlay).toHaveBeenLastCalledWith('correct', { combo: 1 });

    // 1 de 5: "retry".
    await say(user, 'Intentar de nuevo (quedan 2)', ['hello']);
    region = await screen.findByRole('region', { name: 'Inténtalo otra vez' });
    expect(region).toHaveTextContent('Lo que entendí: hello');
    // "Inténtalo otra vez" (menos del 60 %) es un fallo.
    expect(mockPlay).toHaveBeenLastCalledWith('incorrect');
    expect(screen.getByRole('button', { name: 'Intentar de nuevo (quedan 1)' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ver resumen' })).toBeVisible();
  });

  it('al gastar los 3 intentos ya no ofrece repetir, y un 409 de intentos agotados se explica', async () => {
    const api = setupApi({ existingSession: true });
    const user = userEvent.setup();
    renderAt(`/pronunciation/${PRONUNCIATION_SESSION_ID}`);
    await screen.findByRole('heading', { name: 'schedule' }, slow);

    await say(user, 'Dilo', ['shed']);
    await screen.findByRole('button', { name: 'Intentar de nuevo (quedan 2)' });
    await say(user, 'Intentar de nuevo (quedan 2)', ['shed']);
    await screen.findByRole('button', { name: 'Intentar de nuevo (quedan 1)' });
    await say(user, 'Intentar de nuevo (quedan 1)', ['schedule']);

    expect(await screen.findByRole('heading', { name: '¡Excelente!' })).toBeInTheDocument();
    // Dos fallos reinician el combo; el acierto vuelve a empezar en 1.
    expect(mockPlay.mock.calls).toEqual([['incorrect'], ['incorrect'], ['correct', { combo: 1 }]]);
    expect(screen.getByText('No quedan intentos para este ítem.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Intentar de nuevo/ })).not.toBeInTheDocument();
    expect(api.session?.items[0]).toMatchObject({ attemptsLeft: 0, bestQuality: 'excellent' });

    // El siguiente ítem se gastó desde otra pestaña: el back responde 409.
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    for (let i = 0; i < 3; i += 1) api.attempt({ itemId: 'pi-2', alternatives: ['x'] });
    await say(user, 'Dilo', ['meeting']);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ya usaste los 3 intentos de este ítem.',
    );
    // El alert llega antes de que se refresque la sesión: esperar a que el ítem se cierre.
    expect(await screen.findByRole('button', { name: 'Siguiente' })).toBeVisible();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Dilo' })).not.toBeInTheDocument(),
    );
  });

  it('"Saltar" avisa al back y sigue; al final el resumen muestra puntos, tope diario y logros', async () => {
    const api = setupApi({
      pointsBeforeToday: 98,
      newAchievements: [achievement('first-session')],
    });
    const user = userEvent.setup();
    renderAt('/pronunciation');
    await user.click(await screen.findByRole('button', { name: 'Empezar' }));
    await screen.findByRole('heading', { name: 'schedule' }, slow);

    await say(user, 'Dilo', ['schedule']);
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await user.click(screen.getByRole('button', { name: 'Saltar (no puedo hablar ahora)' }));
    expect(await screen.findByRole('heading', { name: 'Nice to meet you, Anna.' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Saltar (no puedo hablar ahora)' }));

    expect(await screen.findByRole('heading', { name: '¡Sesión terminada!' })).toBeInTheDocument();
    expect(api.skipped).toEqual(['pi-2', 'pi-3']);
    expect(api.completions).toBe(1);
    // Con ítems saltados no es perfecta: fanfarria normal al aparecer el resumen.
    expect(mockPlay).toHaveBeenLastCalledWith('complete');
    expect(mockPlay).not.toHaveBeenCalledWith('perfect');
    // El detalle del resumen se prueba con el resumen; aquí, que llegan el tope y los logros.
    expect(screen.getByRole('note')).toHaveTextContent(
      'Llegaste al tope diario de puntos de pronunciación (100). Puedes seguir practicando.',
    );
    expect(screen.getByRole('button', { name: 'Otra práctica' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Volver al panel' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('heading', { name: '¡Logro desbloqueado!' })).toBeInTheDocument();
  });

  it('todos los ítems bien: el combo sube con cada acierto y el resumen suena "perfect"', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt('/pronunciation');
    await user.click(await screen.findByRole('button', { name: 'Empezar' }));
    await screen.findByRole('heading', { name: 'schedule' }, slow);

    await say(user, 'Dilo', ['schedule']);
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await say(user, 'Dilo', ['meeting']);
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await say(user, 'Dilo', ['nice to meet you anna']);
    await user.click(await screen.findByRole('button', { name: 'Ver resumen' }));

    expect(await screen.findByRole('heading', { name: '¡Sesión terminada!' })).toBeInTheDocument();
    expect(mockPlay.mock.calls).toEqual([
      ['correct', { combo: 1 }],
      ['correct', { combo: 2 }],
      ['correct', { combo: 3 }],
      ['perfect'],
    ]);
  });

  it('con una sesión a medias, la página de inicio ofrece "Continuar" sin crear otra', async () => {
    server.use(
      http.get(
        apiUrl('/dashboard'),
        dashboardResolver({
          pronunciation: {
            ...defaultDashboardPronunciation,
            activeSessionId: PRONUNCIATION_SESSION_ID,
          },
        }),
      ),
    );
    const api = setupApi({ existingSession: true });
    api.attempt({ itemId: 'pi-1', alternatives: ['schedule'] });
    const user = userEvent.setup();
    const { router } = renderAt('/pronunciation');

    expect(await screen.findByText(/Tienes una sesión a medias/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Empezar' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Empezar otra' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Continuar' }));

    expect(router.state.location.pathname).toBe(`/pronunciation/${PRONUNCIATION_SESSION_ID}`);
    expect(await screen.findByRole('heading', { name: 'meeting' })).toBeInTheDocument();
    expect(api.attemptBodies).toHaveLength(0);
  });

  it('sin sesión a medias la página de inicio solo ofrece "Empezar"', async () => {
    setupApi();
    renderAt('/pronunciation');

    expect(await screen.findByRole('button', { name: 'Empezar' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Continuar' })).not.toBeInTheDocument();
  });

  it('retoma la sesión en el primer ítem sin trabajar', async () => {
    const api = setupApi({ existingSession: true });
    api.attempt({ itemId: 'pi-1', alternatives: ['schedule'] });
    renderAt(`/pronunciation/${PRONUNCIATION_SESSION_ID}`);

    expect(await screen.findByRole('heading', { name: 'meeting' })).toBeInTheDocument();
    expect(screen.getByText('Ítem 2 de 3')).toBeInTheDocument();
  });

  it('con todo trabajado al retomar ofrece ver el resumen', async () => {
    const api = setupApi({ existingSession: true });
    for (const itemId of ['pi-1', 'pi-2', 'pi-3']) api.attempt({ itemId, alternatives: ['x'] });
    const user = userEvent.setup();
    renderAt(`/pronunciation/${PRONUNCIATION_SESSION_ID}`);

    await user.click(await screen.findByRole('button', { name: 'Ver resumen' }));

    expect(await screen.findByRole('heading', { name: '¡Sesión terminada!' })).toBeVisible();
  });

  it('al recargar una sesión ya completada no hay resumen: lo dice y ofrece otra', async () => {
    const api = setupApi({ existingSession: true });
    api.attempt({ itemId: 'pi-1', alternatives: ['schedule'] });
    api.complete();
    renderAt(`/pronunciation/${PRONUNCIATION_SESSION_ID}`);

    expect(await screen.findByRole('heading', { name: 'Sesión terminada' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Pronunciar' })).toHaveAttribute(
      'href',
      '/pronunciation',
    );
  });

  it('una sesión inexistente o cerrada lo explica', async () => {
    setupApi();
    renderAt(`/pronunciation/${PRONUNCIATION_SESSION_ID}`);

    expect(await screen.findByText('No encontramos esta sesión')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Pronunciar' })).toHaveAttribute(
      'href',
      '/pronunciation',
    );
  });

  it('con el permiso del micrófono negado explica cómo activarlo', async () => {
    setupApi({ existingSession: true });
    const user = userEvent.setup();
    renderAt(`/pronunciation/${PRONUNCIATION_SESSION_ID}`);
    await screen.findByRole('heading', { name: 'schedule' }, slow);

    await user.click(screen.getByRole('button', { name: 'Dilo' }));
    recognition.last().emitError('not-allowed');

    const help = await screen.findByRole('region', { name: 'Activa el micrófono' });
    expect(help).toHaveTextContent('Micrófono');
    expect(help).toHaveTextContent('Permitir');
    // Se puede seguir sin hablar.
    expect(screen.getByRole('button', { name: 'Saltar (no puedo hablar ahora)' })).toBeVisible();
  });
});

describe('Pronunciar sin reconocimiento de voz', () => {
  beforeEach(() => {
    uninstallSpeechRecognition();
    installSpeechSynthesisMock();
  });
  afterEach(() => uninstallSpeechSynthesisMock());

  it('lo explica, deja escuchar el ítem y permite saltar la sesión o ir a Escuchar', async () => {
    const api = setupApi({ existingSession: true });
    const user = userEvent.setup();
    renderAt(`/pronunciation/${PRONUNCIATION_SESSION_ID}`);

    const notice = await screen.findByRole('region', { name: 'Tu navegador no reconoce voz' });
    expect(notice).toHaveTextContent('Chrome o Edge');
    expect(within(notice).getByRole('link', { name: 'Practicar en Escuchar' })).toHaveAttribute(
      'href',
      '/listening',
    );
    expect(screen.queryByRole('button', { name: 'Dilo' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Escuchar: schedule' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Escuchar lento: schedule' })).toBeInTheDocument();

    await user.click(within(notice).getByRole('button', { name: 'Saltar la sesión' }));

    expect(await screen.findByRole('heading', { name: '¡Sesión terminada!' })).toBeVisible();
    expect(api.skipped).toEqual(['pi-1', 'pi-2', 'pi-3']);
  });

  it('la página de inicio también lo avisa', async () => {
    setupApi();
    renderAt('/pronunciation');

    expect(
      await screen.findByRole('region', { name: 'Tu navegador no reconoce voz' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Empezar' })).toBeEnabled();
  });
});

describe('Pronunciar: pista tras dos intentos fallidos', () => {
  beforeEach(() => {
    installSpeechSynthesisMock();
  });
  afterEach(() => uninstallSpeechSynthesisMock());

  const tip = () => screen.queryByRole('note', { name: 'Pista' });

  it('tras el 2.º fallo del mismo ítem (antes del último intento) pide oírlo lento y señala lo no reconocido', async () => {
    setupApi({ existingSession: true });
    const user = userEvent.setup();
    renderAt(`/pronunciation/${PRONUNCIATION_SESSION_ID}`);
    await screen.findByRole('heading', { name: 'schedule' }, slow);

    await say(user, 'Dilo', ['shed']);
    await screen.findByRole('button', { name: 'Intentar de nuevo (quedan 2)' });
    expect(tip()).not.toBeInTheDocument();

    await say(user, 'Intentar de nuevo (quedan 2)', ['shed']);
    await screen.findByRole('button', { name: 'Intentar de nuevo (quedan 1)' });
    const note = screen.getByRole('note', { name: 'Pista' });
    expect(note).toHaveTextContent('Escúchalo lento y fíjate en: schedule');
    expect(
      within(note).getByRole('button', { name: 'Escuchar lento otra vez' }),
    ).toBeInTheDocument();

    // Al acertar desaparece.
    await say(user, 'Intentar de nuevo (quedan 1)', ['schedule']);
    expect(await screen.findByRole('heading', { name: '¡Excelente!' })).toBeInTheDocument();
    expect(tip()).not.toBeInTheDocument();
  });

  it('un acierto en medio no cuenta como fallo: sin pista con un solo intento fallido', async () => {
    setupApi({ existingSession: true });
    const user = userEvent.setup();
    renderAt(`/pronunciation/${PRONUNCIATION_SESSION_ID}`);
    await screen.findByRole('heading', { name: 'schedule' }, slow);

    await say(user, 'Dilo', ['schedule']);
    await screen.findByRole('button', { name: 'Intentar de nuevo (quedan 2)' });
    await say(user, 'Intentar de nuevo (quedan 2)', ['shed']);
    await screen.findByRole('button', { name: 'Intentar de nuevo (quedan 1)' });
    expect(tip()).not.toBeInTheDocument();
  });
});
