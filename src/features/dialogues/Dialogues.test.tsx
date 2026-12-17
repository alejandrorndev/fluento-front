import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routes } from '@/app/routes';
import { createDialoguesApi, dialogueAchievement, midRun, RUN_ID } from '@/test/fixtures/dialogues';
import { SPEECH_PREFERENCES_KEY } from '@/shared/speech/preferences';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import {
  installSpeechSynthesisMock,
  uninstallSpeechSynthesisMock,
  type SpeechSynthesisMock,
} from '@/test/speech-mocks';

const mockPlay = jest.fn<void, [name: string, options?: { combo?: number }]>();
jest.mock('@/shared/sound', () => ({
  useSound: () => mockPlay,
  suppressSounds: () => () => {},
}));

/** Sonidos de la pantalla (sin los de logro/nivel, que pide el aviso de progreso). */
const ownSounds = () =>
  mockPlay.mock.calls.filter(([name]) => name !== 'achievement' && name !== 'levelUp');

const renderAt = (route: string) => renderWithProviders(null, { route, routes });

function setupApi(options: Parameters<typeof createDialoguesApi>[0] = {}) {
  const api = createDialoguesApi(options);
  server.use(...api.handlers);
  return api;
}

type User = ReturnType<typeof userEvent.setup>;

const SLUG = 'job-interview-intro';
const choices = () => screen.findByRole('group', { name: 'Elige tu respuesta' });
const turnLabel = () => screen.getByText(/^Turno/, { selector: 'p' });
const feedback = () => screen.findByRole('status', { name: 'Corrección' });
const conversation = () => screen.getByRole('list', { name: 'Conversación' });

/** Abre el diálogo y pulsa "Empezar". */
async function startDialogue(user: User) {
  await user.click(await screen.findByRole('button', { name: 'Empezar' }));
  return choices();
}

describe('diálogos: conversación', () => {
  it('presenta el diálogo con el objetivo y empieza una partida que queda en la URL', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    const { router } = renderAt(`/dialogues/${SLUG}`);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Entrevista: preséntate' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Preséntate y explica tu experiencia con seguridad.')).toBeVisible();
    await startDialogue(user);

    expect(api.created()).toBe(1);
    expect(router.state.location.search).toBe('?run=run-1');
    expect(conversation()).toHaveTextContent('Could you tell me a bit about yourself?');
    expect(screen.getByText('Sarah', { exact: false, selector: 'p' })).toBeInTheDocument();
    expect(turnLabel()).toHaveTextContent('Turno 1');
  });

  it('las opciones tienen nombre accesible y se eligen con las teclas 1–3; la mejor da ✅', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    renderAt(`/dialogues/${SLUG}`);
    const group = await startDialogue(user);

    const options = within(group).getAllByRole('button');
    expect(options.map((option) => option.textContent)).toEqual([
      '1Opción 1: Yes. I am engineer, five years.',
      "2Opción 2: Sure! I'm a QA engineer with five years of experience.",
      '3Opción 3: No, thank you.',
    ]);
    expect(within(group).getByRole('button', { name: /^Opción 2: Sure!/ })).toHaveAttribute(
      'aria-keyshortcuts',
      '2',
    );

    await user.keyboard('2');

    const status = await feedback();
    expect(status).toHaveTextContent('¡La mejor respuesta!');
    expect(status).toHaveTextContent('+5 puntos ganados');
    expect(status).toHaveTextContent('Natural y claro');
    expect(status).not.toHaveTextContent('Mejor respuesta:');
    expect(api.choicesSent).toEqual([{ choiceId: 'c1-best' }]);
    // Suena una vez, con la corrección.
    expect(mockPlay.mock.calls).toEqual([['correct', { combo: 1 }]]);
    // Tu respuesta queda como burbuja y ya no hay opciones; el foco va a "Continuar".
    expect(conversation()).toHaveTextContent("Sure! I'm a QA engineer");
    expect(screen.queryByRole('group', { name: 'Elige tu respuesta' })).not.toBeInTheDocument();
    const next = screen.getByRole('button', { name: 'Continuar' });
    await waitFor(() => expect(next).toHaveFocus());

    // Más teclas no envían nada mientras se ve la corrección.
    await user.keyboard('1');
    expect(api.choicesSent).toHaveLength(1);

    await user.keyboard('{Enter}');
    const nextGroup = await choices();
    await waitFor(() => expect(nextGroup).toHaveFocus());
    expect(conversation()).toHaveTextContent('Why do you want to work with us?');
    expect(screen.getByText('Sarah dice: Great. Why do you want to work with us?')).toHaveAttribute(
      'aria-live',
      'polite',
    );
    expect(turnLabel()).toHaveTextContent('Turno 2');
    expect(screen.getByRole('list', { name: 'Turnos respondidos' })).toHaveTextContent(
      'Turno 1: Mejor',
    );
  });

  it('una respuesta aceptable da 👍 y enseña la mejor', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt(`/dialogues/${SLUG}`);
    await startDialogue(user);

    await user.keyboard('1');

    const status = await feedback();
    expect(status).toHaveTextContent('👍 Aceptable');
    expect(status).toHaveTextContent('+2 puntos ganados');
    // Aceptable no es un error.
    expect(mockPlay.mock.calls).toEqual([['correct', { combo: 1 }]]);
    expect(status).toHaveTextContent('falta el artículo');
    expect(status).toHaveTextContent(
      "Mejor respuesta: Sure! I'm a QA engineer with five years of experience.",
    );
  });

  it('una respuesta no adecuada da ❌, 0 puntos y la mejor', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt(`/dialogues/${SLUG}`);
    const group = await startDialogue(user);

    await user.click(within(group).getByRole('button', { name: /No, thank you/ }));

    const status = await feedback();
    expect(status).toHaveTextContent('❌ No adecuada');
    expect(status).toHaveTextContent('Sin puntos');
    expect(mockPlay.mock.calls).toEqual([['incorrect']]);
    expect(status).toHaveTextContent('Suena a que rechazas la pregunta.');
    expect(status).toHaveTextContent("Mejor respuesta: Sure! I'm a QA engineer");
  });

  it('"Traducir" muestra y oculta el texto en español de la burbuja', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt(`/dialogues/${SLUG}`);
    await startDialogue(user);

    const translate = within(conversation()).getByRole('button', { name: 'Traducir' });
    expect(translate).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText(/Gracias por venir/)).not.toBeInTheDocument();

    await user.click(translate);
    expect(translate).toHaveAttribute('aria-pressed', 'true');
    const spanish = screen.getByText(
      '¡Hola! Gracias por venir. ¿Podrías contarme un poco sobre ti?',
    );
    expect(spanish).toHaveAttribute('lang', 'es');
    expect(translate).toHaveAttribute('aria-controls', spanish.id);

    await user.click(translate);
    expect(screen.queryByText(/Gracias por venir/)).not.toBeInTheDocument();
  });

  it('al terminar muestra el resumen con estrellas, puntos, bono, conteos y logros; "Repetir" empieza otra', async () => {
    const api = setupApi({ newAchievements: [dialogueAchievement('dialogue-first')] });
    const user = userEvent.setup();
    const { router } = renderAt(`/dialogues/${SLUG}`);
    await startDialogue(user);

    await user.keyboard('2'); // mejor
    await user.click(await screen.findByRole('button', { name: 'Continuar' }));
    await choices();
    await user.keyboard('2'); // no adecuada
    expect(await feedback()).toHaveTextContent('No adecuada');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    const heading = await screen.findByRole('heading', { name: '¡Diálogo completado!' });
    await waitFor(() => expect(heading).toHaveFocus());
    // Con un turno "no adecuada" el final suena "complete", al aparecer el resumen.
    expect(ownSounds()).toEqual([['correct', { combo: 1 }], ['incorrect'], ['complete']]);
    expect(conversation()).toHaveTextContent("Great talking to you! We'll be in touch soon.");
    expect(screen.queryByRole('group', { name: 'Elige tu respuesta' })).not.toBeInTheDocument();

    // 5 de 10 → 1 estrella; 5 puntos de turnos (ya sumados) + 10 de bono, aparte.
    const summary = heading.closest('section')!;
    expect(within(summary).getByRole('img', { name: 'Ganaste 1 de 3 estrellas' })).toBeVisible();
    expect(summary).toHaveTextContent('¡Primera vez que lo completas!');
    expect(within(summary).getByText('Puntos ganados').nextElementSibling).toHaveTextContent('15');
    expect(summary).toHaveTextContent('5 puntos ganados en los turnos');
    expect(summary).toHaveTextContent('+10 de bono por completarlo la primera vez');
    const count = (label: string) => within(summary).getByText(label).closest('div')!;
    expect(count('Mejor')).toHaveTextContent('1');
    expect(count('Aceptable')).toHaveTextContent('0');
    expect(count('No adecuada')).toHaveTextContent('1');

    // Logros: tarjeta en el resumen y aviso emergente.
    const unlocked = within(summary).getByRole('region', { name: /¡Logro desbloqueado!/ });
    expect(unlocked).toHaveTextContent('Rompehielos');
    expect(
      await within(screen.getByRole('region', { name: 'Avisos' })).findByText('Rompehielos'),
    ).toBeInTheDocument();

    expect(within(summary).getByRole('link', { name: 'Más diálogos' })).toHaveAttribute(
      'href',
      '/dialogues',
    );
    await user.click(within(summary).getByRole('button', { name: 'Repetir' }));
    expect(await choices()).toBeInTheDocument();
    expect(api.created()).toBe(2);
    expect(router.state.location.search).toBe('?run=run-2');
    expect(screen.queryByRole('heading', { name: '¡Diálogo completado!' })).not.toBeInTheDocument();
    expect(turnLabel()).toHaveTextContent('Turno 1');
  });

  it('al recargar a mitad de partida la retoma desde el turno actual', async () => {
    const api = setupApi({ runs: [midRun] });
    const user = userEvent.setup();
    renderAt(`/dialogues/${SLUG}?run=${RUN_ID}`);

    const group = await choices();
    expect(screen.queryByRole('button', { name: 'Empezar' })).not.toBeInTheDocument();
    expect(conversation()).toHaveTextContent('Why do you want to work with us?');
    expect(conversation()).not.toHaveTextContent('Could you tell me');
    expect(turnLabel()).toHaveTextContent('Turno 2');

    await user.click(within(group).getByRole('button', { name: /I love your product/ }));
    expect(await feedback()).toHaveTextContent('¡La mejor respuesta!');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    // Dos turnos de 5 puntos: 3 estrellas.
    expect(await screen.findByRole('heading', { name: '¡Perfecto!' })).toBeInTheDocument();
    expect(api.created()).toBe(0);
    // Al retomar no se sabe cómo fue el turno 1: decide el resumen (todos con la mejor).
    expect(ownSounds()).toEqual([['correct', { combo: 1 }], ['perfect']]);
  });

  it('sin respuestas "no adecuada" el combo sube y el final suena "perfect"', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt(`/dialogues/${SLUG}`);
    await startDialogue(user);

    await user.keyboard('2'); // mejor
    await user.click(await screen.findByRole('button', { name: 'Continuar' }));
    const group = await choices();
    await user.click(within(group).getByRole('button', { name: /I love your product/ }));
    await feedback();
    expect(ownSounds()).toEqual([
      ['correct', { combo: 1 }],
      ['correct', { combo: 2 }],
    ]);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(await screen.findByRole('heading', { name: '¡Perfecto!' })).toBeInTheDocument();
    expect(ownSounds()).toEqual([
      ['correct', { combo: 1 }],
      ['correct', { combo: 2 }],
      ['perfect'],
    ]);
  });

  it('cada turno suma sus puntos al momento: pone al día los totales y avisa la racha', async () => {
    setupApi({ streakOnFirstTurn: { currentStreak: 4, dailyBonus: 5 } });
    const user = userEvent.setup();
    const { queryClient } = renderAt(`/dialogues/${SLUG}`);
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');
    await startDialogue(user);
    invalidate.mockClear();

    await user.keyboard('2');

    expect(await feedback()).toHaveTextContent('+5 puntos ganados');
    const toasts = within(screen.getByRole('region', { name: 'Avisos' }));
    expect(await toasts.findByText('¡Racha de 4 días!')).toBeInTheDocument();
    expect(toasts.getByText('+5 bono diario')).toBeInTheDocument();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me', 'stats'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
  });

  it('con una partida a medias, la presentación ofrece "Continuar" y "Empezar de nuevo"', async () => {
    const api = setupApi({ runs: [midRun] });
    const user = userEvent.setup();
    const { router } = renderAt(`/dialogues/${SLUG}`);

    expect(await screen.findByText(/Tienes una partida a medias/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Empezar' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Empezar de nuevo' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Continuar' }));

    expect(router.state.location.search).toBe(`?run=${RUN_ID}`);
    expect(await choices()).toBeInTheDocument();
    expect(turnLabel()).toHaveTextContent('Turno 2');
    expect(api.created()).toBe(0);
  });

  it('"Empezar de nuevo" abandona la partida a medias y empieza otra', async () => {
    const api = setupApi({ runs: [midRun] });
    const user = userEvent.setup();
    const { router } = renderAt(`/dialogues/${SLUG}`);

    await user.click(await screen.findByRole('button', { name: 'Empezar de nuevo' }));

    expect(await choices()).toBeInTheDocument();
    expect(api.created()).toBe(1);
    expect(router.state.location.search).toBe('?run=run-1');
    expect(turnLabel()).toHaveTextContent('Turno 1');
  });

  it('una partida ya terminada al recargar ofrece repetir', async () => {
    setupApi({ runs: [{ ...midRun, status: 'completed', nodeId: 'end' }] });
    renderAt(`/dialogues/${SLUG}?run=${RUN_ID}`);

    expect(await screen.findByText('Esta partida ya terminó.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Repetir' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Elige tu respuesta' })).not.toBeInTheDocument();
  });

  it('una partida que no existe vuelve a la presentación con un aviso', async () => {
    setupApi();
    renderAt(`/dialogues/${SLUG}?run=no-existe`);

    expect(await screen.findByRole('alert')).toHaveTextContent('No encontramos esa partida');
    expect(screen.getByRole('button', { name: 'Empezar' })).toBeInTheDocument();
  });

  it('409: si la partida terminó en otra pestaña lo avisa y deja empezar otra', async () => {
    const api = setupApi({ runs: [midRun], finishedElsewhere: true });
    const user = userEvent.setup();
    renderAt(`/dialogues/${SLUG}?run=${RUN_ID}`);

    await choices();
    await user.keyboard('1');

    expect(await screen.findByText('Esta partida ya terminó.')).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: 'Corrección' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Repetir' }));
    await waitFor(() => expect(api.created()).toBe(1));
  });

  it('un diálogo que no existe muestra el aviso', async () => {
    setupApi();
    renderAt('/dialogues/no-existe');
    expect(
      await screen.findByRole('heading', { name: 'No encontramos este diálogo' }),
    ).toBeInTheDocument();
  });
});

describe('diálogos: 🔊', () => {
  let tts: SpeechSynthesisMock;
  beforeEach(() => {
    localStorage.clear();
    tts = installSpeechSynthesisMock();
  });
  afterEach(() => uninstallSpeechSynthesisMock());

  it('dice la línea del personaje y cada opción sin elegirla; las teclas 1–3 siguen andando', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt(`/dialogues/${SLUG}`);
    const group = await startDialogue(user);

    const line = 'Hi! Thanks for coming in. Could you tell me a bit about yourself?';
    await user.click(within(conversation()).getByRole('button', { name: `Escuchar: ${line}` }));
    expect(tts.current?.text).toBe(line);

    // El 🔊 de una opción es su hermano, con otro nombre: oírla no la elige.
    const speakOption = within(group).getByRole('button', { name: 'Escuchar: No, thank you.' });
    expect(within(group).getByRole('button', { name: /^Opción 3: No, thank you\.$/ })).not.toBe(
      speakOption,
    );
    await user.click(speakOption);
    expect(tts.current?.text).toBe('No, thank you.');
    expect(screen.queryByRole('status', { name: 'Corrección' })).not.toBeInTheDocument();

    // Con el foco en el 🔊, la tecla 2 elige la opción 2.
    await user.keyboard('2');
    expect(await feedback()).toHaveTextContent('¡La mejor respuesta!');
  });

  it('la línea nueva del personaje suena sola y lenta al aparecer, una sola vez', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt(`/dialogues/${SLUG}`);
    await startDialogue(user);

    const first = 'Hi! Thanks for coming in. Could you tell me a bit about yourself?';
    await waitFor(() => expect(tts.utterances.map((u) => u.text)).toEqual([first]));
    expect(tts.utterances[0].rate).toBe(0.75);
    tts.finish();

    await user.keyboard('2');
    await feedback();
    // Responder no repite la línea anterior.
    expect(tts.utterances).toHaveLength(1);

    await user.keyboard('{Enter}');
    await choices();
    await waitFor(() => expect(tts.utterances).toHaveLength(2));
    expect(tts.utterances[1].text).toBe('Great. Why do you want to work with us?');
    expect(tts.utterances[1].rate).toBe(0.75);
  });

  it('con la reproducción automática apagada no suena nada solo', async () => {
    localStorage.setItem(SPEECH_PREFERENCES_KEY, JSON.stringify({ autoplay: false }));
    setupApi();
    const user = userEvent.setup();
    renderAt(`/dialogues/${SLUG}`);
    await startDialogue(user);
    expect(tts.speak).not.toHaveBeenCalled();
  });
});
