import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routes } from '@/app/routes';
import { createMyWordsApi } from '@/test/fixtures/my-words';
import {
  createStoriesApi,
  midStoryRun,
  STORY_RUN_ID,
  storyAchievement,
} from '@/test/fixtures/stories';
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

const SLUG = 'the-lost-laptop';
const renderAt = (route: string) => renderWithProviders(null, { route, routes });

function setupApi(options: Parameters<typeof createStoriesApi>[0] = {}) {
  const api = createStoriesApi(options);
  server.use(...api.handlers);
  return api;
}

type User = ReturnType<typeof userEvent.setup>;

const questionGroup = () => screen.findByRole('group', { name: 'Why is today important for Ana?' });
const feedback = () => screen.getByRole('status', { name: 'Corrección' });
const decisionButton = (name: string | RegExp) => screen.getByRole('button', { name });

async function startReading(user: User) {
  await user.click(await screen.findByRole('button', { name: /^(Empezar a leer|Leer otra vez)$/ }));
  return questionGroup();
}

describe('historias: lectura', () => {
  it('presenta la historia con sus finales y empieza una lectura que queda en la URL', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    const { router } = renderAt(`/stories/${SLUG}`);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'El portátil perdido' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Recomendada')).toBeInTheDocument();
    const endings = screen.getByRole('region', { name: /Finales descubiertos 1\/3/ });
    expect(endings).toHaveTextContent('Final feliz');
    expect(within(endings).getAllByText('???')).toHaveLength(2);
    // Ya tiene un final: invita a releer.
    await user.click(screen.getByRole('button', { name: 'Leer otra vez' }));

    await questionGroup();
    expect(api.created()).toBe(1);
    expect(router.state.location.search).toBe('?run=story-run-1');
    const heading = screen.getByRole('heading', { name: 'Comienza la historia' });
    await waitFor(() => expect(heading).toHaveFocus());
    // El texto sale sin llaves y las palabras del glosario son botones.
    const article = heading.closest('article')!;
    expect(article).toHaveTextContent('Ana gets on the train at 8 a.m.');
    expect(article).not.toHaveTextContent('{{');
    expect(
      within(article).getByRole('button', { name: 'presentation: ver traducción' }),
    ).toHaveAttribute('aria-expanded', 'false');
  });

  it('la decisión queda bloqueada hasta responder; la pregunta se responde con las teclas 1–4', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    renderAt(`/stories/${SLUG}`);
    const group = await startReading(user);

    const options = within(group).getAllByRole('button');
    expect(options).toHaveLength(4);
    expect(options[1]).toHaveAttribute('aria-keyshortcuts', '2');
    const call = decisionButton('Call the train company.');
    expect(call).toBeDisabled();
    expect(call).toHaveAccessibleDescription('Responde la pregunta para poder decidir.');

    await user.click(call);
    expect(api.decisionsSent).toHaveLength(0);

    await user.keyboard('2');

    await waitFor(() => expect(feedback()).toHaveTextContent('¡Correcto!'));
    expect(feedback()).toHaveTextContent('+5 puntos ganados');
    expect(feedback()).toHaveTextContent('El texto dice: “She has a big presentation today.”');
    expect(api.answersSent).toEqual([{ optionId: 'q1-b' }]);
    expect(mockPlay.mock.calls).toEqual([['correct', { combo: 1 }]]);
    expect(within(group).getByRole('button', { name: /Opción 2.*\(correcta\)/ })).toBeDisabled();
    expect(call).toBeEnabled();
    expect(call).not.toHaveAccessibleDescription();
    expect(screen.queryByText('Responde la pregunta para poder decidir.')).not.toBeInTheDocument();

    // Las teclas ya no responden.
    await user.keyboard('1');
    expect(api.answersSent).toHaveLength(1);

    await user.click(call);
    const next = await screen.findByRole('heading', { name: 'Lo que pasa después' });
    await waitFor(() => expect(next).toHaveFocus());
    expect(api.decisionsSent).toEqual([{ optionId: 'd1-call' }]);
    expect(next.closest('article')).toHaveTextContent('Ana calls the train company.');
    expect(await screen.findByRole('group', { name: 'Where is the train going?' })).toBeVisible();
    expect(decisionButton('Take a taxi to Northgate.')).toBeDisabled();
  });

  it('una respuesta incorrecta enseña la correcta y la explicación', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt(`/stories/${SLUG}`);
    const group = await startReading(user);

    await user.click(within(group).getByRole('button', { name: /It is her birthday/ }));

    await waitFor(() => expect(feedback()).toHaveTextContent('No es correcto'));
    expect(feedback()).toHaveTextContent('Sin puntos');
    expect(feedback()).toHaveTextContent('Respuesta correcta: She has a big presentation');
    expect(mockPlay.mock.calls).toEqual([['incorrect']]);
    expect(
      within(group).getByRole('button', { name: /It is her birthday \(tu respuesta\)/ }),
    ).toBeInTheDocument();
    expect(decisionButton('Run back to the station.')).toBeEnabled();
  });

  it('las teclas 1–4 no responden mientras está abierta la ventanita del glosario', async () => {
    const api = setupApi();
    server.use(...createMyWordsApi().handlers);
    const user = userEvent.setup();
    renderAt(`/stories/${SLUG}`);
    await startReading(user);

    await user.click(screen.getByRole('button', { name: 'slides: ver traducción' }));
    const popover = await screen.findByRole('dialog', { name: 'slides' });
    expect(popover).toHaveTextContent('diapositivas');
    await user.keyboard('2');
    expect(api.answersSent).toHaveLength(0);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'slides: ver traducción' })).toHaveFocus(),
    );
  });

  it('"Agregar a mis palabras" envía la palabra con su tipo, nivel y frase de ejemplo', async () => {
    setupApi();
    const words = createMyWordsApi();
    server.use(...words.handlers);
    const user = userEvent.setup();
    renderAt(`/stories/${SLUG}`);
    await startReading(user);

    await user.click(screen.getByRole('button', { name: 'left: ver traducción' }));
    const popover = await screen.findByRole('dialog', { name: 'left' });
    expect(popover).toHaveTextContent('verbo');
    await user.click(within(popover).getByRole('button', { name: 'Agregar a mis palabras' }));

    expect(await within(popover).findByText(/Agregada/)).toBeInTheDocument();
    expect(words.creates).toEqual([
      {
        term: 'left',
        meaningEs: 'dejó',
        partOfSpeech: 'verb',
        cefrLevel: 'A2',
        exampleEn: 'She left it on the train!',
      },
    ]);
  });

  it('al llegar a un final nuevo muestra el tipo, el bono, los aciertos, los finales y los logros', async () => {
    setupApi({ newAchievements: [storyAchievement('story-first')] });
    const user = userEvent.setup();
    renderAt(`/stories/${SLUG}`);
    await startReading(user);

    await user.keyboard('2'); // correcta
    await user.click(decisionButton('Run back to the station.'));
    // s2-run no tiene pregunta: se decide enseguida.
    await screen.findByRole('heading', { name: 'Lo que pasa después' });
    expect(screen.queryByRole('status', { name: 'Corrección' })).not.toBeInTheDocument();
    // Decidir no suena: no hay acierto ni error en un camino.
    expect(ownSounds()).toEqual([['correct', { combo: 1 }]]);
    await user.click(decisionButton('Prepare a plan B.'));

    const heading = await screen.findByRole('heading', { level: 2, name: 'El plan B' });
    await waitFor(() => expect(heading).toHaveFocus());
    // Al llegar al final, siempre "complete" (nunca "perfect").
    expect(ownSounds()).toEqual([['correct', { combo: 1 }], ['complete']]);
    const ending = heading.closest('section')!;
    expect(ending).toHaveTextContent('Final neutral');
    expect(ending).toHaveTextContent('¡Final nuevo!');
    expect(within(ending).getByText(/Puntos ganados/).nextElementSibling).toHaveTextContent('15');
    expect(ending).toHaveTextContent('+10 por final nuevo');
    expect(ending).toHaveTextContent('1 de 1');
    const found = within(ending).getByRole('region', { name: /Finales descubiertos 2\/3/ });
    expect(found).toHaveTextContent('Final feliz');
    expect(found).toHaveTextContent('El plan B');
    expect(within(found).getAllByText('???')).toHaveLength(1);
    // Ya no hay decisión que tomar y el texto del final sigue a la vista.
    expect(screen.getByText(/Ana presents from her phone/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'What now?' })).not.toBeInTheDocument();

    expect(within(ending).getByRole('region', { name: /¡Logro desbloqueado!/ })).toHaveTextContent(
      'Lector',
    );
    expect(
      await within(screen.getByRole('region', { name: 'Avisos' })).findByText('Lector'),
    ).toBeInTheDocument();
    expect(within(ending).getByRole('link', { name: 'Más historias' })).toHaveAttribute(
      'href',
      '/stories',
    );
  });

  it('un final ya descubierto no da bono; "Leer otra vez" empieza otra lectura', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    const { router } = renderAt(`/stories/${SLUG}`);
    await startReading(user);

    await user.keyboard('1'); // incorrecta
    await user.click(decisionButton('Run back to the station.'));
    await user.click(
      await screen.findByRole('button', { name: 'Ask the station staff for help.' }),
    );

    const heading = await screen.findByRole('heading', { level: 2, name: 'Final feliz' });
    const ending = heading.closest('section')!;
    expect(ending).toHaveTextContent('Final bueno');
    expect(ending).not.toHaveTextContent('¡Final nuevo!');
    expect(ending).toHaveTextContent('Ya conocías este final.');
    expect(within(ending).getByText(/Puntos ganados/).nextElementSibling).toHaveTextContent('0');
    expect(ending).not.toHaveTextContent('por final nuevo');

    await user.click(
      within(ending).getByRole('button', { name: 'Leer otra vez para descubrir otro final' }),
    );
    expect(await questionGroup()).toBeInTheDocument();
    expect(api.created()).toBe(2);
    expect(router.state.location.search).toBe('?run=story-run-2');
    expect(
      screen.queryByRole('heading', { name: 'Final feliz', level: 2 }),
    ).not.toBeInTheDocument();
  });

  it('cada respuesta suma sus puntos al momento: pone al día los totales y avisa la racha', async () => {
    setupApi({ streakOnFirstAnswer: { currentStreak: 2, dailyBonus: 5 } });
    const user = userEvent.setup();
    const { queryClient } = renderAt(`/stories/${SLUG}`);
    await startReading(user);
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await user.keyboard('2');

    await waitFor(() => expect(feedback()).toHaveTextContent('+5 puntos ganados'));
    const toasts = within(screen.getByRole('region', { name: 'Avisos' }));
    expect(await toasts.findByText('¡Racha de 2 días!')).toBeInTheDocument();
    expect(toasts.getByText('+5 bono diario')).toBeInTheDocument();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me', 'stats'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });

    // Una decisión que no llega a un final no puntúa: no hay nada que poner al día.
    invalidate.mockClear();
    await user.click(decisionButton('Run back to the station.'));
    await screen.findByRole('heading', { name: 'Lo que pasa después' });
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ['me', 'stats'] });
  });

  it('con una lectura a medias, la presentación ofrece "Continuar" y "Empezar de nuevo"', async () => {
    const api = setupApi({ runs: [midStoryRun] });
    const user = userEvent.setup();
    const { router } = renderAt(`/stories/${SLUG}`);

    expect(await screen.findByText(/Tienes una lectura a medias/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Leer otra vez' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Empezar de nuevo' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Continuar' }));

    expect(router.state.location.search).toBe(`?run=${STORY_RUN_ID}`);
    expect(await screen.findByRole('heading', { name: 'Donde lo dejaste' })).toBeInTheDocument();
    expect(decisionButton('Take a taxi to Northgate.')).toBeDisabled();
    expect(api.created()).toBe(0);
  });

  it('"Empezar de nuevo" abandona la lectura a medias y empieza otra', async () => {
    const api = setupApi({ runs: [midStoryRun] });
    const user = userEvent.setup();
    const { router } = renderAt(`/stories/${SLUG}`);

    await user.click(await screen.findByRole('button', { name: 'Empezar de nuevo' }));

    expect(await questionGroup()).toBeInTheDocument();
    expect(api.created()).toBe(1);
    expect(router.state.location.search).toBe('?run=story-run-1');
  });

  it('al recargar a mitad de la lectura la retoma en el nodo actual', async () => {
    const api = setupApi({ runs: [midStoryRun] });
    const user = userEvent.setup();
    renderAt(`/stories/${SLUG}?run=${STORY_RUN_ID}`);

    const heading = await screen.findByRole('heading', { name: 'Donde lo dejaste' });
    expect(heading.closest('article')).toHaveTextContent('Ana calls the train company.');
    expect(screen.queryByRole('button', { name: 'Empezar a leer' })).not.toBeInTheDocument();
    expect(decisionButton('Take a taxi to Northgate.')).toBeDisabled();

    await user.keyboard('1');
    await waitFor(() => expect(feedback()).toHaveTextContent('¡Correcto!'));
    await user.click(decisionButton('Take a taxi to Northgate.'));

    expect(await screen.findByRole('heading', { level: 2, name: 'Final feliz' })).toBeVisible();
    expect(api.created()).toBe(0);
  });

  it('al retomar con la pregunta ya respondida muestra la corrección y deja decidir', async () => {
    const api = setupApi({ runs: [{ ...midStoryRun, answeredWith: 'q2-b' }] });
    const user = userEvent.setup();
    renderAt(`/stories/${SLUG}?run=${STORY_RUN_ID}`);

    await screen.findByRole('heading', { name: 'Donde lo dejaste' });
    expect(feedback()).toHaveTextContent('No es correcto');
    expect(feedback()).toHaveTextContent('Respuesta correcta: To Northgate, the last stop');
    expect(
      screen.getByRole('button', { name: /Back to the café \(tu respuesta\)/ }),
    ).toBeDisabled();
    await user.keyboard('1');
    expect(api.answersSent).toHaveLength(0);

    await user.click(decisionButton('Take a taxi to Northgate.'));
    expect(await screen.findByRole('heading', { level: 2, name: 'Final feliz' })).toBeVisible();
    // La corrección que ya estaba no vuelve a sonar; el final, sí.
    expect(ownSounds()).toEqual([['complete']]);
  });

  it('si la pregunta se respondió en otra pestaña (409) deja decidir', async () => {
    const api = setupApi({ runs: [midStoryRun], answeredElsewhere: true });
    const user = userEvent.setup();
    renderAt(`/stories/${SLUG}?run=${STORY_RUN_ID}`);

    await screen.findByRole('heading', { name: 'Donde lo dejaste' });
    await user.keyboard('2');

    await waitFor(() =>
      expect(feedback()).toHaveTextContent('Ya habías respondido esta pregunta.'),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(decisionButton('Wait at the café.'));
    expect(await screen.findByRole('heading', { level: 2, name: 'Demasiado tarde' })).toBeVisible();
    expect(api.decisionsSent).toEqual([{ optionId: 'd2-wait' }]);
  });

  it('una lectura ya terminada se retoma en su final, sin resumen', async () => {
    setupApi({ runs: [{ ...midStoryRun, status: 'completed', nodeId: 'end-happy' }] });
    renderAt(`/stories/${SLUG}?run=${STORY_RUN_ID}`);

    const heading = await screen.findByRole('heading', { level: 2, name: 'Final feliz' });
    const ending = heading.closest('section')!;
    expect(ending).not.toHaveTextContent('Puntos ganados');
    // Retomar un final ya visto no suena.
    expect(mockPlay).not.toHaveBeenCalled();
    expect(
      within(ending).getByRole('button', { name: 'Leer otra vez para descubrir otro final' }),
    ).toBeEnabled();
  });

  it('una lectura que no existe vuelve a la presentación con un aviso', async () => {
    setupApi();
    renderAt(`/stories/${SLUG}?run=${STORY_RUN_ID}`);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No encontramos esa lectura. Empieza una nueva.',
    );
    expect(screen.getByRole('button', { name: 'Leer otra vez' })).toBeInTheDocument();
  });

  it('si la lectura terminó en otra pestaña (409) lo avisa y deja empezar otra', async () => {
    setupApi({ runs: [midStoryRun], finishedElsewhere: true });
    const user = userEvent.setup();
    renderAt(`/stories/${SLUG}?run=${STORY_RUN_ID}`);
    await screen.findByRole('heading', { name: 'Donde lo dejaste' });

    await user.keyboard('1');

    expect(await screen.findByText('Esta lectura ya terminó.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Más historias' })).toHaveAttribute('href', '/stories');
  });

  it('si el servidor pide la pregunta (400 STORY_QUESTION_PENDING) recupera la lectura', async () => {
    const api = setupApi({ questionPendingOnce: true });
    const user = userEvent.setup();
    renderAt(`/stories/${SLUG}`);
    await startReading(user);
    await user.keyboard('2');
    await waitFor(() => expect(feedback()).toHaveTextContent('¡Correcto!'));

    await user.click(decisionButton('Call the train company.'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Primero responde la pregunta');
    // El lector se monta de nuevo con la lectura del servidor, que trae la respuesta guardada.
    await screen.findByRole('heading', { name: 'Donde lo dejaste' });
    expect(feedback()).toHaveTextContent('¡Correcto!');
    await user.click(decisionButton('Call the train company.'));
    expect(await screen.findByRole('heading', { name: 'Lo que pasa después' })).toBeVisible();
    expect(api.decisionsSent).toHaveLength(2);
  });

  it('una historia que no existe muestra el aviso', async () => {
    setupApi();
    renderAt('/stories/no-existe');

    expect(
      await screen.findByRole('heading', { name: 'No encontramos esta historia' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver historias' })).toHaveAttribute('href', '/stories');
  });
});

describe('historias: 🔊', () => {
  let tts: SpeechSynthesisMock;
  beforeEach(() => {
    localStorage.clear();
    tts = installSpeechSynthesisMock();
  });
  afterEach(() => uninstallSpeechSynthesisMock());

  it('cada párrafo se oye sin marcadores y el glosario dice el término; la pregunta no trae 🔊', async () => {
    const api = setupApi();
    server.use(...createMyWordsApi().handlers);
    const user = userEvent.setup();
    renderAt(`/stories/${SLUG}`);
    const group = await startReading(user);

    // Las opciones de la pregunta no se pueden oír (darían pistas al elegir).
    expect(within(group).queryAllByRole('button', { name: /^Escuchar/ })).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Escuchar el párrafo 1' }));
    expect(tts.current?.text).toBe(
      'Ana gets on the train at 8 a.m. She has a big presentation today.',
    );
    expect(screen.getByRole('button', { name: 'Escuchar el párrafo 2' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'slides: ver traducción' }));
    const popover = await screen.findByRole('dialog', { name: 'slides' });
    await user.click(within(popover).getByRole('button', { name: 'Escuchar: slides' }));
    expect(tts.current?.text).toBe('slides');
    expect(screen.getByRole('dialog', { name: 'slides' })).toBeInTheDocument();
    await user.keyboard('{Escape}');

    // Con el foco fuera de la ventanita, las teclas 1–4 siguen respondiendo.
    await user.click(screen.getByRole('button', { name: 'Escuchar el párrafo 1' }));
    await user.keyboard('2');
    await waitFor(() => expect(api.answersSent).toHaveLength(1));
  });
});
