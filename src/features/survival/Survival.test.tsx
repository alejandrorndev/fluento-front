import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { routes } from '@/app/routes';
import { achievement } from '@/test/fixtures/achievements';
import {
  createSurvivalApi,
  NEXT_RUN_ID,
  RUN_ID,
  survivalStatusResolver,
  survivalWords,
} from '@/test/fixtures/survival';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import {
  installSpeechSynthesisMock,
  uninstallSpeechSynthesisMock,
  type SpeechSynthesisMock,
} from '@/test/speech-mocks';

const mockPlay = jest.fn<void, [string, { combo?: number }?]>();
jest.mock('@/shared/sound', () => ({
  useSound: () => mockPlay,
  playSound: (...args: Parameters<typeof mockPlay>) => mockPlay(...args),
  suppressSounds: () => () => {},
}));

/** Sonidos de la partida, sin los de nivel y logros (los pide `useProgressUpdate`). */
const gameSounds = () =>
  mockPlay.mock.calls.filter(([name]) => name !== 'levelUp' && name !== 'achievement');

const renderAt = (route: string) => renderWithProviders(null, { route, routes });

function setupApi(options: Parameters<typeof createSurvivalApi>[0] = {}) {
  const api = createSurvivalApi(options);
  server.use(...api.handlers);
  return api;
}

const gameState = () => screen.getByRole('region', { name: 'Estado de la partida' });
const feedback = () => screen.findByRole('region', { name: 'Corrección' });
const hearts = (kind: 'full' | 'empty') => screen.queryAllByTestId(`heart-${kind}`);
const statValue = (label: string) => screen.getByText(label).closest('div')!.querySelector('dd');

describe('supervivencia', () => {
  it('se llega desde la navegación y empieza una partida con 5 vidas', async () => {
    setupApi();
    const user = userEvent.setup();
    const { router } = renderAt('/');

    const nav = screen.getByRole('navigation', { name: 'Principal' });
    await user.click(within(nav).getByRole('link', { name: 'Supervivencia' }));

    expect(router.state.location.pathname).toBe('/survival');
    expect(
      await screen.findByText('Tienes 5 vidas. Cada error cuesta una. ¿Hasta dónde llegas?'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Tu récord/)).toHaveTextContent('Tu récord: 7 aciertos');

    await user.click(screen.getByRole('button', { name: 'Empezar' }));

    expect(await screen.findByRole('region', { name: 'Elige el significado' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/survival/${RUN_ID}`);
    expect(within(gameState()).getByText('5 de 5 vidas')).toBeInTheDocument();
    expect(hearts('full')).toHaveLength(5);
    expect(gameState()).toHaveTextContent('Aciertos: 0');
    expect(gameState()).toHaveTextContent('Récord: 7');
  });

  it('juega hasta quedarse sin vidas: corazones, corrección y fin de partida', async () => {
    const api = setupApi({ maxLives: 2 });
    const user = userEvent.setup();
    renderAt('/survival');

    await user.click(await screen.findByRole('button', { name: 'Empezar' }));
    await screen.findByRole('region', { name: 'Elige el significado' });

    // Fallo en opción múltiple: se pierde un corazón.
    await user.click(screen.getByRole('button', { name: /equipaje/ }));
    let result = await feedback();
    expect(within(result).getByText('¡Casi!')).toBeInTheDocument();
    expect(within(result).getByText(/Respuesta correcta/)).toHaveTextContent(
      'Respuesta correcta: postpone = posponer',
    );
    expect(within(result).getByText('equipaje')).toHaveClass('line-through');
    expect(within(result).getByText('Te queda 1 vida.')).toBeInTheDocument();
    expect(mockPlay).toHaveBeenLastCalledWith('lifeLost');
    expect(within(gameState()).getByText('1 de 2 vidas')).toBeInTheDocument();
    expect(hearts('full')).toHaveLength(1);
    expect(hearts('empty')).toHaveLength(1);
    expect(hearts('empty')[0]).toHaveClass('motion-safe:animate-heart-lost');
    expect(screen.getByRole('button', { name: 'Siguiente' })).toHaveFocus();
    await user.keyboard('{Enter}');

    // Escritura: segundo fallo, la partida termina.
    expect(screen.getByRole('textbox', { name: 'Palabra que falta' })).toHaveFocus();
    await user.keyboard('dedline{Enter}');
    result = await feedback();
    expect(within(result).getByText('¡Te quedaste sin vidas!')).toBeInTheDocument();
    // La vida perdida suena con la corrección; el fin de partida, al ver el final.
    expect(gameSounds()).toEqual([['lifeLost'], ['lifeLost']]);
    expect(within(gameState()).getByText('0 de 2 vidas')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Terminar partida' })).not.toBeInTheDocument();
    expect(api.answerBodies).toEqual([
      { exerciseId: 'sx-1', answer: 'sx-1-x0' },
      { exerciseId: 'sx-2', answer: 'dedline' },
    ]);

    await user.click(screen.getByRole('button', { name: 'Ver resultado' }));

    expect(screen.getByRole('heading', { name: '¡Sin vidas!' })).toBeInTheDocument();
    expect(gameSounds()).toEqual([['lifeLost'], ['lifeLost'], ['gameOver']]);
    expect(statValue('Aciertos')).toHaveTextContent('0');
    expect(statValue('Puntos ganados')).toHaveTextContent('0');
    expect(screen.queryByText('¡Nuevo récord!')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/');
  });

  it('responde todas, celebra el récord y vuelve a jugar', async () => {
    setupApi({ bestScore: 2 });
    const user = userEvent.setup();
    const { router } = renderAt('/survival');

    await user.click(await screen.findByRole('button', { name: 'Empezar' }));
    await screen.findByRole('region', { name: 'Elige el significado' });

    await user.keyboard('1');
    let result = await feedback();
    expect(within(result).getByText('¡Correcto!')).toBeInTheDocument();
    expect(gameState()).toHaveTextContent('Aciertos: 1');
    // Los puntos del acierto ya son tuyos (corte 5.1).
    expect(gameState()).toHaveTextContent('Puntos ganados: 5');
    await user.keyboard('{Enter}');
    await user.keyboard('Deadline{Enter}');
    result = await feedback();
    expect(within(result).getByText('¡Correcto!')).toBeInTheDocument();
    await user.keyboard('{Enter}');
    await user.keyboard('1');
    await feedback();
    await user.click(screen.getByRole('button', { name: 'Ver resultado' }));

    expect(screen.getByRole('heading', { name: '¡Las respondiste todas!' })).toBeInTheDocument();
    // Combo de aciertos seguidos y, sin perder vidas, `perfect` al ver el final.
    expect(gameSounds()).toEqual([
      ['correct', { combo: 1 }],
      ['correct', { combo: 2 }],
      ['correct', { combo: 3 }],
      ['perfect'],
    ]);
    expect(statValue('Aciertos')).toHaveTextContent('3');
    expect(statValue('Puntos ganados')).toHaveTextContent('15');
    expect(screen.getByRole('status')).toHaveTextContent('¡Nuevo récord!');

    await user.click(screen.getByRole('button', { name: 'Jugar otra vez' }));

    expect(await screen.findByRole('region', { name: 'Elige el significado' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/survival/${NEXT_RUN_ID}`);
    expect(within(gameState()).getByText('5 de 5 vidas')).toBeInTheDocument();
    expect(gameState()).toHaveTextContent('Récord: 3');
  });

  it('retoma la partida abierta al recargar, y "Terminar partida" pide confirmación', async () => {
    const api = setupApi({ openRun: true });
    // Un fallo y un acierto ya guardados en el servidor.
    api.answer({ exerciseId: 'sx-1', answer: 'sx-1-x1' });
    api.answer({ exerciseId: 'sx-2', answer: 'deadline' });
    const user = userEvent.setup();
    renderAt(`/survival/${RUN_ID}`);

    expect(await screen.findByRole('heading', { name: 'agenda' })).toBeInTheDocument();
    expect(within(gameState()).getByText('4 de 5 vidas')).toBeInTheDocument();
    expect(gameState()).toHaveTextContent('Aciertos: 1');

    await user.click(screen.getByRole('button', { name: 'Terminar partida' }));
    let dialog = screen.getByRole('dialog', { name: '¿Terminar la partida?' });
    expect(dialog).toHaveTextContent('Te quedas con 1 acierto');
    await user.click(within(dialog).getByRole('button', { name: 'Seguir jugando' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.run?.status).toBe('open');

    await user.click(screen.getByRole('button', { name: 'Terminar partida' }));
    dialog = screen.getByRole('dialog', { name: '¿Terminar la partida?' });
    await user.click(within(dialog).getByRole('button', { name: 'Terminar partida' }));

    expect(await screen.findByRole('heading', { name: 'Partida terminada' })).toBeInTheDocument();
    // Lo respondido antes de recargar no suena; terminar a mano cierra con `complete`.
    expect(gameSounds()).toEqual([['complete']]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(statValue('Aciertos')).toHaveTextContent('1');
    expect(statValue('Puntos ganados')).toHaveTextContent('5');
    expect(screen.queryByText('¡Nuevo récord!')).not.toBeInTheDocument();
    expect(screen.getByText(/Tu récord/)).toHaveTextContent('Tu récord: 7');
  });

  it('con una partida abierta, el inicio y el panel ofrecen "Continuar partida"', async () => {
    setupApi({ openRun: true });
    const user = userEvent.setup();
    const { router } = renderAt('/');

    const card = (await screen.findByRole('heading', { name: 'Supervivencia' })).closest(
      'section',
    )!;
    const resume = await within(card).findByRole('link', { name: 'Continuar partida' });
    expect(resume).toHaveAttribute('href', `/survival/${RUN_ID}`);

    await user.click(
      within(screen.getByRole('navigation')).getByRole('link', { name: 'Supervivencia' }),
    );
    expect(router.state.location.pathname).toBe('/survival');
    expect(await screen.findByRole('link', { name: 'Continuar partida' })).toHaveAttribute(
      'href',
      `/survival/${RUN_ID}`,
    );
    expect(screen.queryByRole('button', { name: 'Empezar' })).not.toBeInTheDocument();
  });

  it('cada respuesta suma sus puntos al momento: pone al día los totales y avisa la racha', async () => {
    setupApi({ streakOnFirstAnswer: { currentStreak: 9, dailyBonus: 5 } });
    const user = userEvent.setup();
    const { queryClient } = renderAt('/survival');
    await user.click(await screen.findByRole('button', { name: 'Empezar' }));
    await screen.findByRole('region', { name: 'Elige el significado' });
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await user.keyboard('1');

    await feedback();
    const toasts = within(screen.getByRole('region', { name: 'Avisos' }));
    expect(await toasts.findByText('¡Racha de 9 días!')).toBeInTheDocument();
    expect(toasts.getByText('+5 bono diario')).toBeInTheDocument();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me', 'stats'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
    // La partida sigue abierta: el estado de Supervivencia no cambia todavía.
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ['survival'] });
  });

  it('si la partida ya terminó en el servidor, al responder muestra el final', async () => {
    const api = setupApi({ openRun: true, maxLives: 1 });
    const user = userEvent.setup();
    renderAt(`/survival/${RUN_ID}`);
    await screen.findByRole('region', { name: 'Elige el significado' });

    // Otra pestaña la terminó.
    api.answer({ exerciseId: 'sx-1', answer: 'sx-1-x0' });
    await user.keyboard('1');

    expect(await screen.findByRole('heading', { name: '¡Sin vidas!' })).toBeInTheDocument();
    // Terminada en otra pestaña: aquí no se vio ninguna corrección ni el momento del final.
    expect(gameSounds()).toEqual([]);
  });

  it('perder una vida reinicia el combo y, si se responden todas con fallos, suena `complete`', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt('/survival');

    await user.click(await screen.findByRole('button', { name: 'Empezar' }));
    await screen.findByRole('region', { name: 'Elige el significado' });

    await user.keyboard('1');
    await feedback();
    await user.keyboard('{Enter}');
    await user.keyboard('dedline{Enter}');
    await feedback();
    await user.keyboard('{Enter}');
    await user.keyboard('1');
    await feedback();
    await user.click(screen.getByRole('button', { name: 'Ver resultado' }));

    expect(screen.getByRole('heading', { name: '¡Las respondiste todas!' })).toBeInTheDocument();
    expect(gameSounds()).toEqual([
      ['correct', { combo: 1 }],
      ['lifeLost'],
      ['correct', { combo: 1 }],
      ['complete'],
    ]);
  });

  it('una palabra propia sin ejemplo pide escribirla a partir del significado', async () => {
    setupApi({
      words: [{ term: 'standup', meaningEs: 'reunión diaria', exampleEn: null, type: 'write' }],
    });
    const user = userEvent.setup();
    renderAt('/survival');

    await user.click(await screen.findByRole('button', { name: 'Empezar' }));
    const card = await screen.findByRole('region', { name: 'Escribe la palabra' });
    expect(within(card).getByText('Escribe en inglés: reunión diaria')).toBeInTheDocument();
    expect(within(card).queryByText('Completa la frase')).not.toBeInTheDocument();

    const input = within(card).getByRole('textbox', { name: 'Palabra en inglés' });
    expect(input).toHaveFocus();
    await user.type(input, 'standup{Enter}');
    expect(within(await feedback()).getByText('¡Correcto!')).toBeInTheDocument();
  });

  it('una partida que no existe muestra el aviso', async () => {
    setupApi();
    renderAt('/survival/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');

    expect(await screen.findByText('No encontramos esta partida')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Supervivencia' })).toHaveAttribute(
      'href',
      '/survival',
    );
  });
});

describe('supervivencia: logros', () => {
  const toasts = () => screen.getByRole('region', { name: 'Avisos' });
  const achievementCards = () => screen.queryByRole('region', { name: /Logros? desbloqueados?/ });

  it('la respuesta que termina la partida avisa los logros y el final muestra sus tarjetas', async () => {
    setupApi({
      maxLives: 1,
      newAchievements: [achievement('survival-10'), achievement('streak-3')],
    });
    const user = userEvent.setup();
    const { queryClient } = renderAt('/survival');
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await user.click(await screen.findByRole('button', { name: 'Empezar' }));
    await screen.findByRole('region', { name: 'Elige el significado' });
    await user.click(screen.getByRole('button', { name: /equipaje/ }));
    await feedback();

    // El aviso sale ya con la corrección, antes del final.
    const statuses = within(toasts()).getAllByRole('status');
    expect(statuses).toHaveLength(2);
    expect(statuses[0]).toHaveTextContent(/¡Logro desbloqueado!\s*Superviviente I/);
    expect(statuses[1]).toHaveTextContent(/¡Logro desbloqueado!\s*En racha I/);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['achievements'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });

    await user.click(screen.getByRole('button', { name: 'Ver resultado' }));

    expect(screen.getByRole('heading', { name: '¡Sin vidas!' })).toBeInTheDocument();
    const cards = screen.getByRole('region', { name: '¡Logros desbloqueados!' });
    expect(within(cards).getByText('Superviviente I')).toBeInTheDocument();
    expect(within(cards).getByText('En racha I')).toBeInTheDocument();
  });

  it('las respuestas que no terminan la partida no avisan nada', async () => {
    setupApi({ newAchievements: [achievement('survival-10')] });
    const user = userEvent.setup();
    renderAt('/survival');

    await user.click(await screen.findByRole('button', { name: 'Empezar' }));
    await screen.findByRole('region', { name: 'Elige el significado' });
    await user.keyboard('1');
    await feedback();

    expect(within(toasts()).queryByRole('status')).not.toBeInTheDocument();
  });

  it('al terminar la partida a mano también avisa y muestra los logros', async () => {
    setupApi({ openRun: true, newAchievements: [achievement('survival-10')] });
    const user = userEvent.setup();
    renderAt(`/survival/${RUN_ID}`);

    await user.click(await screen.findByRole('button', { name: 'Terminar partida' }));
    const dialog = screen.getByRole('dialog', { name: '¿Terminar la partida?' });
    await user.click(within(dialog).getByRole('button', { name: 'Terminar partida' }));

    expect(await screen.findByRole('heading', { name: 'Partida terminada' })).toBeInTheDocument();
    const cards = screen.getByRole('region', { name: '¡Logro desbloqueado!' });
    expect(within(cards).getByText('Superviviente I')).toBeInTheDocument();
    expect(within(toasts()).getByRole('status')).toHaveTextContent(/Superviviente I/);
  });

  it('sin logros nuevos el final no muestra tarjetas', async () => {
    setupApi({ openRun: true });
    const user = userEvent.setup();
    renderAt(`/survival/${RUN_ID}`);

    await user.click(await screen.findByRole('button', { name: 'Terminar partida' }));
    const dialog = screen.getByRole('dialog', { name: '¿Terminar la partida?' });
    await user.click(within(dialog).getByRole('button', { name: 'Terminar partida' }));

    expect(await screen.findByRole('heading', { name: 'Partida terminada' })).toBeInTheDocument();
    expect(achievementCards()).not.toBeInTheDocument();
    expect(within(toasts()).queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('supervivencia en el panel', () => {
  it('muestra el récord y "Jugar"', async () => {
    renderAt('/');

    const card = (await screen.findByRole('heading', { name: 'Supervivencia' })).closest(
      'section',
    )!;
    expect(await within(card).findByText(/Tu récord/)).toHaveTextContent('Tu récord: 7 aciertos');
    expect(within(card).getByRole('link', { name: 'Jugar' })).toHaveAttribute('href', '/survival');
  });

  it('bloqueada: muestra cuántas palabras faltan con barra de progreso', async () => {
    server.use(
      http.get(apiUrl('/survival'), survivalStatusResolver({ unlocked: false, startedWords: 12 })),
    );
    renderAt('/');

    const card = (await screen.findByRole('heading', { name: 'Supervivencia' })).closest(
      'section',
    )!;
    expect(await within(card).findByText(/Aprende 20 palabras para desbloquear/)).toHaveTextContent(
      'Aprende 20 palabras para desbloquear (12/20)',
    );
    const bar = within(card).getByRole('progressbar', { name: 'Palabras para desbloquear' });
    expect(bar).toHaveAttribute('aria-valuenow', '12');
    expect(bar).toHaveAttribute('aria-valuemax', '20');
    expect(within(card).queryByRole('link', { name: 'Jugar' })).not.toBeInTheDocument();
  });

  it('bloqueada: la página de Supervivencia no deja empezar', async () => {
    setupApi({ unlocked: false, startedWords: 5 });
    renderAt('/survival');

    expect(await screen.findByText(/Aprende 20 palabras para desbloquear/)).toHaveTextContent(
      '(5/20)',
    );
    expect(screen.queryByRole('button', { name: 'Empezar' })).not.toBeInTheDocument();
  });
});

describe('supervivencia: 🔊', () => {
  let tts: SpeechSynthesisMock;
  beforeEach(() => {
    localStorage.clear();
    tts = installSpeechSynthesisMock();
  });
  afterEach(() => uninstallSpeechSynthesisMock());

  it('dice el término visible; en Escribir solo aparece después de responder', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt('/survival');
    await user.click(await screen.findByRole('button', { name: 'Empezar' }));

    // Opción múltiple: el término está a la vista; oírlo no responde y la tecla 1 sigue andando.
    const choice = await screen.findByRole('region', { name: 'Elige el significado' });
    await user.click(within(choice).getByRole('button', { name: 'Escuchar: postpone' }));
    expect(tts.current?.text).toBe('postpone');
    expect(screen.queryByRole('region', { name: 'Corrección' })).not.toBeInTheDocument();
    await user.keyboard('1');
    let result = await feedback();
    expect(within(result).getByRole('button', { name: 'Escuchar: postpone' })).toBeInTheDocument();
    await user.click(within(result).getByRole('button', { name: 'Siguiente' }));

    // Escribir: se pide el término en inglés; ningún 🔊 hasta responder.
    await screen.findByRole('textbox', { name: 'Palabra que falta' });
    expect(screen.queryAllByRole('button', { name: /^Escuchar/ })).toHaveLength(0);
    await user.keyboard('dedline{Enter}');
    result = await feedback();
    await user.click(within(result).getByRole('button', { name: 'Escuchar: deadline' }));
    expect(tts.current?.text).toBe('deadline');
  });
});

describe('pista tras varios fallos en la partida', () => {
  const tip = () => screen.queryByRole('note', { name: 'Pista' });
  const fiveWords = [
    ...survivalWords,
    {
      term: 'luggage',
      meaningEs: 'equipaje de mano',
      exampleEn: 'My luggage is heavy.',
      type: 'choice' as const,
    },
    {
      term: 'meeting',
      meaningEs: 'reunión',
      exampleEn: 'The meeting starts at nine.',
      type: 'write' as const,
    },
  ];

  it('sin pista con 2 fallos; tras el 3.º, los ejercicios siguientes la muestran', async () => {
    const api = setupApi({ openRun: true, words: fiveWords });
    // Dos fallos ya guardados (dos vidas perdidas): al retomar cuentan.
    api.answer({ exerciseId: 'sx-1', answer: 'sx-1-x1' });
    api.answer({ exerciseId: 'sx-2', answer: 'nope' });
    const user = userEvent.setup();
    renderAt(`/survival/${RUN_ID}`);

    expect(await screen.findByRole('heading', { name: 'agenda' })).toBeInTheDocument();
    expect(tip()).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /descartada/ })).not.toBeInTheDocument();

    // 3.er fallo.
    await user.click(screen.getByRole('button', { name: /equipaje/ }));
    await user.click(within(await feedback()).getByRole('button', { name: 'Siguiente' }));

    // Opción múltiple con pista: dos incorrectas tachadas, nunca la correcta.
    expect(await screen.findByRole('heading', { name: 'luggage' })).toBeInTheDocument();
    expect(tip()).toHaveTextContent('Quitamos dos opciones que no son.');
    expect(screen.getByRole('button', { name: /reunión/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('button', { name: /puntual/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('button', { name: /equipaje de mano/ })).not.toHaveAttribute(
      'aria-disabled',
    );
    expect(screen.getAllByRole('button', { name: /descartada/ })).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: /equipaje de mano/ }));
    await user.click(within(await feedback()).getByRole('button', { name: 'Siguiente' }));

    // Escritura con pista: primera letra y largo (sin ejemplo en español, no se muestra).
    const note = await screen.findByRole('note', { name: 'Pista' });
    expect(note).toHaveTextContent('Empieza por «m» y tiene 7 letras.');
    expect(note).not.toHaveTextContent('Ejemplo');
  });

  it('una palabra con needsHint muestra la pista desde el primer ejercicio', async () => {
    setupApi({
      openRun: true,
      words: [{ ...survivalWords[0], needsHint: true }, ...survivalWords.slice(1)],
    });
    renderAt(`/survival/${RUN_ID}`);

    expect(await screen.findByRole('heading', { name: 'postpone' })).toBeInTheDocument();
    expect(tip()).toHaveTextContent('Quitamos dos opciones que no son.');
    expect(screen.getByRole('button', { name: /posponer/ })).not.toHaveAttribute('aria-disabled');
  });
});
