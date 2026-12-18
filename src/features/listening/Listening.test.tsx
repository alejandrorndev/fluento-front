import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { routes } from '@/app/routes';
import { MOBILE_TAB_COUNT, NAV_ITEMS } from '@/app/shell/nav-items';
import {
  answerFor,
  createListeningApi,
  fixtureItems,
  LISTENING_SESSION_ID,
  listeningAchievement,
  serverSession,
} from '@/test/fixtures/listening';
import { dashboardResolver, defaultDashboardListening } from '@/test/fixtures/dashboard';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { SPEECH_PREFERENCES_KEY, writeSpeechPreferences } from '@/shared/speech/preferences';
import {
  fakeVoice,
  installSpeechSynthesisMock,
  uninstallSpeechSynthesisMock,
  type SpeechSynthesisMock,
} from '@/test/speech-mocks';

/** Sonidos pedidos y, por cada uno, si la supresión (voz o micrófono) estaba activa al pedirlo. */
const mockPlay = jest.fn<void, [name: string, options?: { combo?: number }]>();
const mockSound = { suppressed: 0, playedWhileSuppressed: [] as boolean[] };
jest.mock('@/shared/sound', () => ({
  useSound: () => (name: string, options?: { combo?: number }) => {
    mockSound.playedWhileSuppressed.push(mockSound.suppressed > 0);
    if (options) mockPlay(name, options);
    else mockPlay(name);
  },
  suppressSounds: () => {
    mockSound.suppressed += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      mockSound.suppressed -= 1;
    };
  },
}));

const renderAt = (route: string) => renderWithProviders(null, { route, routes });

function setupApi(options: Parameters<typeof createListeningApi>[0] = {}) {
  const api = createListeningApi(options);
  server.use(...api.handlers);
  return api;
}

type User = ReturnType<typeof userEvent.setup>;

const spoken = (tts: SpeechSynthesisMock) => tts.utterances.map((utterance) => utterance.text);
const feedback = () => screen.findByRole('status', { name: 'Corrección' });
const chooseRegion = () => screen.findByRole('region', { name: 'Elige lo que oíste' });
const dictationInput = () => screen.findByRole('textbox', { name: 'Lo que oíste, en inglés' });

/** Sesión en el servidor con el `choose` ya respondido bien: toca el dictado. */
const chooseAnswered = () => {
  const session = serverSession();
  session.items[0].answer = answerFor(session.items[0], { optionId: 'opt-c' });
  return session;
};

async function startSession(user: User) {
  await user.click(await screen.findByRole('button', { name: 'Empezar' }));
  return chooseRegion();
}

let tts: SpeechSynthesisMock;
beforeEach(() => {
  tts = installSpeechSynthesisMock();
  mockSound.suppressed = 0;
  mockSound.playedWhileSuppressed = [];
});
afterEach(() => {
  uninstallSpeechSynthesisMock();
  localStorage.removeItem(SPEECH_PREFERENCES_KEY);
});

describe('escuchar: elegir lo que se oyó', () => {
  it('empieza una sesión, el audio suena solo y sin mostrar el texto; se responde con las teclas 1–4', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    const { router } = renderAt('/listening');

    expect(await screen.findByRole('heading', { level: 1, name: 'Escuchar' })).toBeInTheDocument();
    const region = await startSession(user);

    expect(api.created()).toBe(1);
    expect(router.state.location.pathname).toBe('/listening/listening-new-1');
    // Suena una vez al aparecer, a velocidad lenta.
    await waitFor(() => expect(spoken(tts)).toEqual(['apple']));
    expect(tts.utterances[0].rate).toBe(0.75);
    // Los botones no revelan lo que suena y no hay texto fuera de las opciones.
    expect(within(region).getByRole('button', { name: 'Escuchar el audio' })).toBeVisible();
    expect(within(region).getByRole('button', { name: 'Escuchar lento' })).toBeVisible();
    expect(within(region).queryByText('apple', { selector: ':not(button *)' })).toBeNull();
    expect(screen.getByRole('progressbar', { name: 'Ítems respondidos' })).toHaveAttribute(
      'aria-valuetext',
      '0 de 2',
    );

    const options = within(within(region).getByRole('group', { name: 'Opciones' })).getAllByRole(
      'button',
    );
    expect(options.map((option) => option.textContent)).toEqual([
      '1apply',
      '2maple',
      '3apple',
      '4chapel',
    ]);
    expect(options[2]).toHaveAttribute('aria-keyshortcuts', '3');

    await user.keyboard('3');

    const status = await feedback();
    expect(status).toHaveTextContent('¡Correcto!');
    expect(status).toHaveTextContent('+5 puntos ganados');
    expect(status).toHaveTextContent('Sonó: apple');
    expect(api.answersSent).toEqual([{ itemId: 'item-1', optionId: 'opt-c' }]);
    // La voz seguía sonando al responder: al aparecer la corrección se corta, se libera la
    // supresión y entonces suena el acierto (una sola vez).
    expect(mockPlay.mock.calls).toEqual([['correct', { combo: 1 }]]);
    expect(mockSound.playedWhileSuppressed).toEqual([false]);
    expect(mockSound.suppressed).toBe(0);
    expect(screen.getByRole('progressbar', { name: 'Ítems respondidos' })).toHaveAttribute(
      'aria-valuetext',
      '1 de 2',
    );
    const next = screen.getByRole('button', { name: 'Siguiente' });
    await waitFor(() => expect(next).toHaveFocus());

    // Más teclas no envían nada mientras se ve la corrección.
    await user.keyboard('1');
    expect(api.answersSent).toHaveLength(1);

    await user.keyboard('{Enter}');
    expect(await dictationInput()).toHaveFocus();
    await waitFor(() => expect(spoken(tts)).toEqual(['apple', 'thank you']));
  });

  it('una opción equivocada revela lo que sonó y tacha lo elegido', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt('/listening');
    await startSession(user);

    await user.keyboard('2');

    const status = await feedback();
    expect(status).toHaveTextContent('No era eso');
    expect(status).toHaveTextContent('Era: apple');
    expect(status).toHaveTextContent('Elegiste: maple');
    expect(status).not.toHaveTextContent('puntos');
    expect(within(status).getByText('maple')).toHaveClass('line-through');
    expect(mockPlay.mock.calls).toEqual([['incorrect']]);
    expect(mockSound.playedWhileSuppressed).toEqual([false]);
  });

  it('🔊 repite el audio y 🐢 lo dice más lento; un clic mientras suena lo detiene', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt('/listening');
    const region = await startSession(user);
    await waitFor(() => expect(spoken(tts)).toEqual(['apple']));

    // La reproducción automática es lenta: queda marcada la 🐢.
    const replay = within(region).getByRole('button', { name: 'Escuchar el audio' });
    const slow = within(region).getByRole('button', { name: 'Escuchar lento' });
    expect(slow).toHaveAttribute('aria-pressed', 'true');
    expect(replay).toHaveAttribute('aria-pressed', 'false');
    tts.finish();
    await waitFor(() => expect(slow).toHaveAttribute('aria-pressed', 'false'));

    await user.click(replay);
    expect(spoken(tts)).toEqual(['apple', 'apple']);
    expect(tts.utterances[1].rate).toBe(1);
    await user.click(replay);
    expect(tts.cancel).toHaveBeenCalled();

    await user.click(within(region).getByRole('button', { name: 'Escuchar lento' }));
    expect(spoken(tts)).toEqual(['apple', 'apple', 'apple']);
    expect(tts.utterances[2].rate).toBe(0.75);
  });

  it('con la reproducción automática apagada en Ajustes, no suena hasta tocar 🔊', async () => {
    writeSpeechPreferences({ autoplay: false });
    setupApi();
    const user = userEvent.setup();
    renderAt('/listening');
    const region = await startSession(user);
    expect(tts.speak).not.toHaveBeenCalled();

    await user.click(within(region).getByRole('button', { name: 'Escuchar el audio' }));
    expect(spoken(tts)).toEqual(['apple']);
    expect(tts.utterances[0].rate).toBe(1);
  });
});

describe('escuchar: dictado', () => {
  it('retoma la sesión en el primer ítem sin responder, con su progreso', async () => {
    setupApi({ sessions: [chooseAnswered()] });
    renderAt(`/listening/${LISTENING_SESSION_ID}`);

    expect(await dictationInput()).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Ítems respondidos' })).toHaveAttribute(
      'aria-valuetext',
      '1 de 2',
    );
    expect(
      within(screen.getByRole('region', { name: 'Progreso de la sesión' })).getByText(
        'Puntos ganados:',
      ).parentElement,
    ).toHaveTextContent('5');
    await waitFor(() => expect(spoken(tts)).toEqual(['thank you']));
  });

  it('exacto: se envía con Enter y da los puntos', async () => {
    const api = setupApi({ sessions: [chooseAnswered()] });
    const user = userEvent.setup();
    renderAt(`/listening/${LISTENING_SESSION_ID}`);

    const comprobar = await screen.findByRole('button', { name: 'Comprobar' });
    expect(comprobar).toBeDisabled();
    await user.type(await dictationInput(), 'Thank you{Enter}');

    const status = await feedback();
    expect(status).toHaveTextContent('¡Correcto!');
    expect(status).toHaveTextContent('+8 puntos ganados');
    expect(status).toHaveTextContent('Sonó: thank you');
    expect(status).not.toHaveTextContent('Escribiste');
    expect(api.answersSent).toEqual([{ itemId: 'item-2', text: 'Thank you' }]);
    expect(screen.getByRole('button', { name: 'Ver resultado' })).toBeInTheDocument();
  });

  it('casi: cuenta como correcto y muestra la nota', async () => {
    setupApi({ sessions: [chooseAnswered()] });
    const user = userEvent.setup();
    renderAt(`/listening/${LISTENING_SESSION_ID}`);

    await user.type(await dictationInput(), 'thank yo{Enter}');

    const status = await feedback();
    expect(status).toHaveTextContent('¡Casi perfecto!');
    expect(status).toHaveTextContent('+8 puntos ganados');
    expect(status).toHaveTextContent('Casi: revisa la ortografía.');
    // "Casi" cuenta como acierto.
    expect(mockPlay).toHaveBeenCalledWith('correct', { combo: 1 });
    expect(status).toHaveTextContent('Escribiste: thank yo');
  });

  it('"No lo entendí" envía la respuesta vacía y se acepta sin drama: neutro, sin sonido de error', async () => {
    const api = setupApi({ sessions: [chooseAnswered()] });
    const user = userEvent.setup();
    renderAt(`/listening/${LISTENING_SESSION_ID}`);

    await user.click(await screen.findByRole('button', { name: 'No lo entendí' }));

    const status = await feedback();
    expect(status).toHaveTextContent('Sin problema');
    expect(status).toHaveTextContent('Era: «thank you»');
    expect(status).not.toHaveTextContent('No era eso');
    expect(status).not.toHaveTextContent('No escribiste nada esta vez.');
    expect(status).not.toHaveClass('bg-error/10');
    const card = screen.getByRole('region', { name: 'Corrección' });
    expect(card).not.toHaveClass('border-error/60');
    expect(card.className).not.toMatch(/animate-shake/);
    expect(api.answersSent).toEqual([{ itemId: 'item-2', text: '' }]);
    expect(mockPlay).not.toHaveBeenCalledWith('incorrect');

    // Se vuelve a oír en lento.
    await user.click(within(status).getByRole('button', { name: 'Escuchar lento: thank you' }));
    expect(tts.utterances.at(-1)?.rate).toBe(0.75);
    // Y se sigue como siempre.
    expect(screen.getByRole('button', { name: 'Ver resultado' })).toBeEnabled();
  });

  it('mal: revela lo que sonó y suena el error', async () => {
    setupApi({ sessions: [chooseAnswered()] });
    const user = userEvent.setup();
    renderAt(`/listening/${LISTENING_SESSION_ID}`);

    await user.type(await dictationInput(), 'nope{Enter}');

    const status = await feedback();
    expect(status).toHaveTextContent('No era eso');
    expect(status).toHaveTextContent('Era: thank you');
    expect(mockPlay.mock.calls).toEqual([['incorrect']]);
  });

  it('mal escrito: tacha lo que se escribió', async () => {
    setupApi({ sessions: [chooseAnswered()] });
    const user = userEvent.setup();
    renderAt(`/listening/${LISTENING_SESSION_ID}`);

    await user.type(await dictationInput(), 'tank ewe{Enter}');

    const status = await feedback();
    expect(status).toHaveTextContent('No era eso');
    expect(within(status).getByText('tank ewe')).toHaveClass('line-through');
  });
});

describe('escuchar: errores y estados', () => {
  it('409 "ya respondido": vuelve a pedir la sesión y sigue con el siguiente ítem sin error', async () => {
    const api = setupApi({ sessions: [serverSession()], answeredElsewhereOnce: true });
    const user = userEvent.setup();
    renderAt(`/listening/${LISTENING_SESSION_ID}`);
    await chooseRegion();

    await user.keyboard('1');

    expect(await dictationInput()).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(api.answersSent).toHaveLength(1);
    expect(screen.getByRole('progressbar', { name: 'Ítems respondidos' })).toHaveAttribute(
      'aria-valuetext',
      '1 de 2',
    );
  });

  it('409 "sesión terminada" (se empezó otra): muestra la sesión cerrada', async () => {
    setupApi({ sessions: [serverSession()] });
    const user = userEvent.setup();
    renderAt(`/listening/${LISTENING_SESSION_ID}`);
    await chooseRegion();
    // Otra pestaña empezó una sesión nueva: esta queda abandonada en el servidor.
    const other = createListeningApi({ sessions: [serverSession({ status: 'abandoned' })] });
    server.use(...other.handlers);

    await user.keyboard('1');

    expect(await screen.findByRole('heading', { name: 'Sesión cerrada' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Empezar otra sesión' })).toBeInTheDocument();
  });

  it('una sesión que no existe enlaza a Escuchar', async () => {
    setupApi();
    renderAt('/listening/nope');

    expect(await screen.findByText('No encontramos esta sesión')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Escuchar' })).toHaveAttribute(
      'href',
      '/listening',
    );
  });

  it('sin palabras estudiadas, invita a estudiar', async () => {
    setupApi({ notEnoughWords: true });
    const user = userEvent.setup();
    renderAt('/listening');

    await user.click(await screen.findByRole('button', { name: 'Empezar' }));

    expect(
      await screen.findByText('Aún no hay palabras para escuchar. Estudia algunas primero.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a estudiar' })).toHaveAttribute('href', '/study');
  });

  it('sin síntesis de voz: "Tu navegador no puede leer en voz alta" y no deja empezar', async () => {
    uninstallSpeechSynthesisMock();
    setupApi();
    renderAt('/listening');

    expect(
      await screen.findByRole('heading', { name: 'Tu navegador no puede leer en voz alta' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Chrome, Edge o Safari/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Empezar' })).not.toBeInTheDocument();
  });

  it('sin voces en inglés: el mismo aviso, también dentro de una sesión', async () => {
    uninstallSpeechSynthesisMock();
    tts = installSpeechSynthesisMock({
      voices: [fakeVoice({ name: 'Google español', lang: 'es-ES' })],
    });
    setupApi({ sessions: [serverSession()] });
    renderAt(`/listening/${LISTENING_SESSION_ID}`);

    expect(
      await screen.findByRole('heading', { name: 'Tu navegador no puede leer en voz alta' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/ninguna voz en inglés/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Elige lo que oíste' })).not.toBeInTheDocument();
    expect(tts.speak).not.toHaveBeenCalled();
  });
});

describe('escuchar: progreso continuo (corte 5.1)', () => {
  /** El panel dice que hay una sesión a medias. */
  const withActiveSession = (activeSessionId: string | null) =>
    server.use(
      http.get(
        apiUrl('/dashboard'),
        dashboardResolver({ listening: { ...defaultDashboardListening, activeSessionId } }),
      ),
    );

  it('cada respuesta suma sus puntos al momento: pone al día los totales y avisa la racha', async () => {
    setupApi({ streakOnFirstAnswer: { currentStreak: 6, dailyBonus: 5 } });
    const user = userEvent.setup();
    const { queryClient } = renderAt('/listening');
    await startSession(user);
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await user.keyboard('3');

    expect(await feedback()).toHaveTextContent('+5 puntos ganados');
    const toasts = within(screen.getByRole('region', { name: 'Avisos' }));
    expect(await toasts.findByText('¡Racha de 6 días!')).toBeInTheDocument();
    expect(toasts.getByText('+5 bono diario')).toBeInTheDocument();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me', 'stats'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
    expect(
      within(screen.getByRole('region', { name: 'Progreso de la sesión' })).getByText(
        'Puntos ganados:',
      ).parentElement,
    ).toHaveTextContent('5');
  });

  it('con una sesión a medias, "Continuar" la retoma sin crear otra', async () => {
    withActiveSession(LISTENING_SESSION_ID);
    const api = setupApi({ sessions: [chooseAnswered()] });
    const user = userEvent.setup();
    const { router } = renderAt('/listening');

    expect(await screen.findByText(/Tienes una sesión a medias/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Empezar' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Continuar' }));

    expect(router.state.location.pathname).toBe(`/listening/${LISTENING_SESSION_ID}`);
    expect(await dictationInput()).toBeInTheDocument();
    expect(api.created()).toBe(0);
  });

  it('"Empezar otra" abandona la sesión a medias y crea una nueva', async () => {
    withActiveSession(LISTENING_SESSION_ID);
    const api = setupApi({ sessions: [chooseAnswered()] });
    const user = userEvent.setup();
    const { router } = renderAt('/listening');

    await user.click(await screen.findByRole('button', { name: 'Empezar otra' }));

    expect(await chooseRegion()).toBeInTheDocument();
    expect(api.created()).toBe(1);
    expect(router.state.location.pathname).toBe('/listening/listening-new-1');
  });

  it('sin sesión a medias solo ofrece "Empezar"', async () => {
    withActiveSession(null);
    setupApi();
    renderAt('/listening');

    expect(await screen.findByRole('button', { name: 'Empezar' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Continuar' })).not.toBeInTheDocument();
    expect(screen.queryByText(/sesión a medias/)).not.toBeInTheDocument();
  });
});

describe('escuchar: fin de la sesión', () => {
  it('al terminar completa la sesión, avisa los logros con un toast y pasa al resumen', async () => {
    const api = setupApi({
      newAchievements: [
        listeningAchievement('listening-first'),
        listeningAchievement('listening-perfect'),
      ],
    });
    const user = userEvent.setup();
    renderAt('/listening');
    await startSession(user);

    await user.keyboard('3');
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await user.type(await dictationInput(), 'thank you{Enter}');
    await user.click(await screen.findByRole('button', { name: 'Ver resultado' }));

    // El contenido del resumen se prueba en ListeningSummary.test.tsx.
    await waitFor(() => expect(api.completed()).toBe(1));
    expect(screen.queryByRole('region', { name: 'Corrección' })).not.toBeInTheDocument();
    expect(await screen.findAllByText('¡Logro desbloqueado!')).toHaveLength(2);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    // Dos aciertos seguidos (el combo sube) y, sin errores, la fanfarria perfecta al final (los
    // sonidos de logro/nivel los pide el aviso de progreso, aparte).
    const own = mockPlay.mock.calls.filter(
      ([name]) => name !== 'achievement' && name !== 'levelUp',
    );
    expect(own).toEqual([['correct', { combo: 1 }], ['correct', { combo: 2 }], ['perfect']]);
  });

  it('con algún error, el final suena "complete"', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    renderAt('/listening');
    await startSession(user);

    await user.keyboard('2');
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await user.type(await dictationInput(), 'thank you{Enter}');
    await user.click(await screen.findByRole('button', { name: 'Ver resultado' }));

    await waitFor(() => expect(api.completed()).toBe(1));
    await waitFor(() => expect(mockPlay).toHaveBeenLastCalledWith('complete'));
    // El fallo reinició el combo.
    expect(mockPlay.mock.calls).toEqual([['incorrect'], ['correct', { combo: 1 }], ['complete']]);
  });

  it('si se recargó tras el último ítem, "Ver resultado" completa la sesión', async () => {
    const session = chooseAnswered();
    session.items[1].answer = answerFor(session.items[1], { text: 'thank you' });
    const api = setupApi({ sessions: [session] });
    const user = userEvent.setup();
    renderAt(`/listening/${LISTENING_SESSION_ID}`);

    await user.click(await screen.findByRole('button', { name: 'Ver resultado' }));

    await waitFor(() => expect(api.completed()).toBe(1));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});

describe('escuchar: navegación', () => {
  it('"Escuchar" va después de Historias, fuera de las pestañas fijas del celular', () => {
    const index = NAV_ITEMS.findIndex((item) => item.to === '/listening');
    const stories = NAV_ITEMS.findIndex((item) => item.to === '/stories');
    expect(index).toBe(stories + 1);
    expect(index).toBeGreaterThanOrEqual(MOBILE_TAB_COUNT);
    expect(NAV_ITEMS[index].label).toBe('Escuchar');
  });

  it('el enlace "Escuchar" del menú queda activo en la página', async () => {
    setupApi();
    renderAt('/listening');

    const nav = await screen.findByRole('navigation', { name: 'Principal' });
    expect(within(nav).getByRole('link', { name: 'Escuchar' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});

describe('escuchar: pista tras varios fallos', () => {
  const tip = () => screen.queryByRole('note', { name: 'Pista' });

  /** Cinco ítems con los dos primeros ya fallados (al retomar, cuentan). */
  const twoMistakes = () => {
    const [choose, dictation] = fixtureItems();
    const session = serverSession({
      items: [
        choose,
        dictation,
        { id: 'item-3', type: 'dictation', audioText: 'see you soon', meaningEs: 'hasta pronto' },
        {
          id: 'item-4',
          type: 'choose',
          audioText: 'orange',
          options: [
            { id: 'o-a', text: 'range' },
            { id: 'o-b', text: 'orange' },
            { id: 'o-c', text: 'arrange' },
            { id: 'o-d', text: 'origin' },
          ],
          answerId: 'o-b',
          meaningEs: 'naranja',
        },
        {
          id: 'item-5',
          type: 'dictation',
          audioText: 'Good morning, Anna!',
          meaningEs: 'buenos días, Anna',
        },
      ],
    });
    session.items[0].answer = answerFor(session.items[0], { optionId: 'opt-a' });
    session.items[1].answer = answerFor(session.items[1], { text: 'thanks' });
    return session;
  };

  it('"No lo entendí" no suma para la pista: con 2 fallos y un saltado sigue sin pista', async () => {
    setupApi({ sessions: [twoMistakes()] });
    const user = userEvent.setup();
    renderAt(`/listening/${LISTENING_SESSION_ID}`);

    await dictationInput();
    await user.click(screen.getByRole('button', { name: 'No lo entendí' }));
    await feedback();
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    const region = await chooseRegion();
    expect(within(region).queryByRole('note', { name: 'Pista' })).not.toBeInTheDocument();
  });

  it('sin pista con 2 fallos; tras el 3.º, "choose" da la primera letra y el dictado las iniciales', async () => {
    setupApi({ sessions: [twoMistakes()] });
    const user = userEvent.setup();
    renderAt(`/listening/${LISTENING_SESSION_ID}`);

    await user.type(await dictationInput(), 'see you');
    expect(tip()).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    await feedback();
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    const region = await chooseRegion();
    expect(within(region).getByRole('note', { name: 'Pista' })).toHaveTextContent(
      'Escúchalo lento 🐢 · empieza por «o»',
    );
    // La pista no muestra lo que suena.
    expect(within(region).getByRole('note', { name: 'Pista' })).not.toHaveTextContent('orange');
    await user.keyboard('2');
    await feedback();
    await user.click(screen.getByRole('button', { name: /Siguiente|Ver resultado/ }));

    expect(await dictationInput()).toBeInTheDocument();
    expect(tip()).toHaveTextContent('Son 3 palabras: g… m… a…');
  });

  it('sin fallos no hay pista', async () => {
    setupApi({ sessions: [serverSession()] });
    renderAt(`/listening/${LISTENING_SESSION_ID}`);

    expect(await chooseRegion()).toBeInTheDocument();
    expect(tip()).not.toBeInTheDocument();
  });
});
