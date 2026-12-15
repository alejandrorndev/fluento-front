import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { achievement } from '@/test/fixtures/achievements';
import { createMyWordsApi, MY_WORDS_TOPIC, ownWord } from '@/test/fixtures/my-words';
import { fixtureTopics } from '@/test/fixtures/vocabulary';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import {
  installSpeechSynthesisMock,
  uninstallSpeechSynthesisMock,
  type SpeechSynthesisMock,
} from '@/test/speech-mocks';
import { TopicPicker } from './TopicPicker';
import { VocabularyPage } from './VocabularyPage';

const renderPage = (route = '/vocabulary') =>
  renderWithProviders(null, {
    route,
    routes: [{ path: '/vocabulary', element: <VocabularyPage /> }],
  });

function setupApi(options: Parameters<typeof createMyWordsApi>[0] = {}) {
  const api = createMyWordsApi(options);
  server.use(...api.handlers);
  return api;
}

afterEach(() => server.events.removeAllListeners());

const kickoff = ownWord({
  id: 'mine-kickoff',
  term: 'kickoff',
  meaningEs: 'reunión diaria',
  exampleEn: 'Our kickoff starts at nine.',
  exampleEs: 'Nuestra reunión diaria empieza a las nueve.',
  cefrLevel: 'A2',
});
const onboarding = ownWord({
  id: 'mine-onboarding',
  term: 'onboarding',
  meaningEs: 'incorporación',
});

const dialog = () => screen.getByRole('dialog');
const field = (name: string) => within(dialog()).getByLabelText(name, { exact: false });
const wordCard = (term: string) => screen.getByRole('article', { name: term });
/** Escribe de una vez (pegando) para que las pruebas largas no se alarguen tecla a tecla. */
async function fill(user: ReturnType<typeof userEvent.setup>, element: HTMLElement, text: string) {
  await user.click(element);
  await user.paste(text);
}
const openAddDialog = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: 'Agregar palabra' }));
  return dialog();
};

describe('palabras propias en "Mi vocabulario"', () => {
  it('agrega una palabra: valida como el back, la crea y aparece en la lista como "Mía"', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText('26 palabras')).toBeInTheDocument();

    const form = await openAddDialog(user);
    expect(within(form).getByRole('heading', { name: 'Agregar palabra' })).toBeInTheDocument();

    // Vacío: errores en los obligatorios y el foco en el primero.
    await user.click(within(form).getByRole('button', { name: 'Agregar palabra' }));
    const term = field('Palabra en inglés');
    expect(term).toHaveFocus();
    expect(term).toHaveAttribute('aria-invalid', 'true');
    expect(term).toHaveAccessibleDescription(/Escribe la palabra en inglés\./);
    expect(field('Significado en español')).toHaveAccessibleDescription(
      /Escribe qué significa en español\./,
    );
    expect(field('Tipo de palabra')).toHaveAccessibleDescription('Elige el tipo de palabra.');
    expect(api.creates).toHaveLength(0);

    // Tras el primer intento, los errores se corrigen al escribir.
    await user.type(term, 'kickoff');
    expect(term).not.toHaveAttribute('aria-invalid');
    await fill(user, field('Significado en español'), 'reunión diaria');
    await user.selectOptions(field('Tipo de palabra'), 'Sustantivo');
    const example = field('Frase de ejemplo en inglés');
    await fill(user, example, 'Our meeting starts at nine.');
    expect(example).toHaveAccessibleDescription(/La frase debe incluir «kickoff»\./);

    await user.clear(example);
    await fill(user, example, 'Our Kickoff starts at nine.');
    await user.click(within(form).getByRole('button', { name: 'Agregar palabra' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.creates).toEqual([
      {
        term: 'kickoff',
        meaningEs: 'reunión diaria',
        partOfSpeech: 'noun',
        exampleEn: 'Our Kickoff starts at nine.',
      },
    ]);
    expect(screen.getByRole('status')).toHaveTextContent(
      '¡Listo! Agregaste «kickoff» a tus palabras.',
    );
    expect(await screen.findByText('27 palabras')).toBeInTheDocument();
    const card = wordCard('kickoff');
    expect(within(card).getByText('Mía')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Editar kickoff' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Borrar kickoff' })).toBeInTheDocument();
    // Las del catálogo no son propias: sin insignia ni acciones.
    const catalog = wordCard('agenda');
    expect(within(catalog).queryByText('Mía')).not.toBeInTheDocument();
    expect(
      within(catalog).queryByRole('button', { name: /Editar|Borrar/ }),
    ).not.toBeInTheDocument();
  });

  it('agregar una palabra que desbloquea un logro lo avisa y pone al día logros y panel', async () => {
    setupApi({ initial: [kickoff, onboarding], newAchievements: [achievement('own-words-5')] });
    const user = userEvent.setup();
    const { queryClient } = renderPage();
    await screen.findByText('28 palabras');
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    const form = await openAddDialog(user);
    await fill(user, field('Palabra en inglés'), 'deadline');
    await fill(user, field('Significado en español'), 'fecha límite');
    await user.selectOptions(field('Tipo de palabra'), 'Sustantivo');
    await user.click(within(form).getByRole('button', { name: 'Agregar palabra' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const toasts = screen.getByRole('region', { name: 'Avisos' });
    expect(within(toasts).getByRole('status')).toHaveTextContent(
      /¡Logro desbloqueado!\s*Mi diccionario/,
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['achievements'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
  });

  it('agregar una palabra sin logros nuevos no muestra avisos', async () => {
    setupApi();
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('26 palabras');

    const form = await openAddDialog(user);
    await fill(user, field('Palabra en inglés'), 'deadline');
    await fill(user, field('Significado en español'), 'fecha límite');
    await user.selectOptions(field('Tipo de palabra'), 'Sustantivo');
    await user.click(within(form).getByRole('button', { name: 'Agregar palabra' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const toasts = screen.getByRole('region', { name: 'Avisos' });
    expect(within(toasts).queryByRole('status')).not.toBeInTheDocument();
  });

  it('el duplicado se marca en la palabra y el límite como aviso del formulario', async () => {
    setupApi({ initial: [kickoff] });
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('article', { name: 'kickoff' });

    const form = await openAddDialog(user);
    await user.type(field('Palabra en inglés'), 'KickOff');
    await fill(user, field('Significado en español'), 'otra cosa');
    await user.selectOptions(field('Tipo de palabra'), 'Verbo');
    await user.click(within(form).getByRole('button', { name: 'Agregar palabra' }));

    const term = field('Palabra en inglés');
    await waitFor(() => expect(term).toHaveAttribute('aria-invalid', 'true'));
    expect(term).toHaveAccessibleDescription(/Ya tienes esta palabra en tu lista\./);
    expect(term).toHaveFocus();

    server.use(
      http.post(apiUrl('/my-words'), () =>
        HttpResponse.json(
          {
            statusCode: 409,
            code: 'MY_WORDS_LIMIT_REACHED',
            message: 'Llegaste al máximo de 500 palabras propias.',
          },
          { status: 409 },
        ),
      ),
    );
    await user.clear(term);
    await user.type(term, 'sprint');
    expect(term).not.toHaveAttribute('aria-invalid');
    await user.click(within(form).getByRole('button', { name: 'Agregar palabra' }));

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(
      'Llegaste al máximo de 500 palabras propias.',
    );
    expect(dialog()).toBeInTheDocument();
  });

  it('los errores de validación del back se muestran en sus campos', async () => {
    setupApi();
    server.use(
      http.post(apiUrl('/my-words'), () =>
        HttpResponse.json(
          {
            statusCode: 400,
            code: 'VALIDATION_ERROR',
            message: 'Los datos enviados no son válidos.',
            details: [{ field: 'exampleEn', messages: ['exampleEn must contain term'] }],
          },
          { status: 400 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('26 palabras');

    const form = await openAddDialog(user);
    await user.type(field('Palabra en inglés'), 'run');
    await user.type(field('Significado en español'), 'correr');
    await user.selectOptions(field('Tipo de palabra'), 'Verbo');
    await fill(user, field('Frase de ejemplo en inglés'), 'I run daily.');
    await user.click(within(form).getByRole('button', { name: 'Agregar palabra' }));

    const example = field('Frase de ejemplo en inglés');
    await waitFor(() => expect(example).toHaveAttribute('aria-invalid', 'true'));
    expect(example).toHaveAccessibleDescription(/Revisa la frase: debe incluir la palabra\./);
    expect(example).toHaveFocus();
  });

  it('edita una palabra propia: el formulario viene relleno y solo se envía lo que cambió', async () => {
    const api = setupApi({ initial: [kickoff] });
    const user = userEvent.setup();
    renderPage();

    const card = await screen.findByRole('article', { name: 'kickoff' });
    await user.click(within(card).getByRole('button', { name: 'Editar kickoff' }));

    const form = dialog();
    expect(within(form).getByRole('heading', { name: 'Editar palabra' })).toBeInTheDocument();
    expect(field('Palabra en inglés')).toHaveValue('kickoff');
    expect(field('Significado en español')).toHaveValue('reunión diaria');
    expect(field('Tipo de palabra')).toHaveValue('noun');
    expect(field('Nivel')).toHaveValue('A2');
    expect(field('Frase de ejemplo en inglés')).toHaveValue('Our kickoff starts at nine.');
    expect(field('Traducción del ejemplo')).toHaveValue(
      'Nuestra reunión diaria empieza a las nueve.',
    );

    await user.clear(field('Significado en español'));
    await fill(user, field('Significado en español'), 'reunión de equipo');
    await user.clear(field('Frase de ejemplo en inglés'));
    await user.clear(field('Traducción del ejemplo'));
    await user.click(within(form).getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.updates).toEqual([
      {
        id: 'mine-kickoff',
        body: { meaningEs: 'reunión de equipo', exampleEn: null, exampleEs: null },
      },
    ]);
    expect(screen.getByRole('status')).toHaveTextContent('Guardaste «kickoff».');
    const updated = wordCard('kickoff');
    expect(await within(updated).findByText('reunión de equipo')).toBeInTheDocument();
    expect(within(updated).getByText('Sin frase de ejemplo')).toBeInTheDocument();
  });

  it('guardar sin cambios cierra el diálogo sin llamar a la API', async () => {
    const api = setupApi({ initial: [kickoff] });
    const user = userEvent.setup();
    renderPage();

    const card = await screen.findByRole('article', { name: 'kickoff' });
    const edit = within(card).getByRole('button', { name: 'Editar kickoff' });
    await user.click(edit);
    await user.click(within(dialog()).getByRole('button', { name: 'Guardar cambios' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.updates).toHaveLength(0);
    expect(edit).toHaveFocus();
  });

  it('borra con confirmación; "Cancelar" no borra y el foco vuelve al título', async () => {
    const api = setupApi({ initial: [kickoff, onboarding] });
    const user = userEvent.setup();
    renderPage();

    const card = await screen.findByRole('article', { name: 'kickoff' });
    await user.click(within(card).getByRole('button', { name: 'Borrar kickoff' }));
    expect(
      within(dialog()).getByRole('heading', { name: '¿Borrar esta palabra?' }),
    ).toBeInTheDocument();
    expect(dialog()).toHaveTextContent('Vas a borrar kickoff y tu progreso con ella.');

    await user.click(within(dialog()).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.deletes).toHaveLength(0);

    await user.click(within(card).getByRole('button', { name: 'Borrar kickoff' }));
    await user.click(within(dialog()).getByRole('button', { name: 'Sí, borrar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.deletes).toEqual(['mine-kickoff']);
    expect(screen.getByRole('status')).toHaveTextContent('Borraste «kickoff».');
    expect(screen.getByRole('heading', { name: 'Mi vocabulario', level: 1 })).toHaveFocus();
    await waitFor(() =>
      expect(screen.queryByRole('article', { name: 'kickoff' })).not.toBeInTheDocument(),
    );
    expect(wordCard('onboarding')).toBeInTheDocument();
  });

  it('una palabra en una sesión o partida abierta no se borra y se explica por qué', async () => {
    const api = setupApi({ initial: [kickoff], inUseIds: ['mine-kickoff'] });
    const user = userEvent.setup();
    renderPage();

    const card = await screen.findByRole('article', { name: 'kickoff' });
    await user.click(within(card).getByRole('button', { name: 'Borrar kickoff' }));
    await user.click(within(dialog()).getByRole('button', { name: 'Sí, borrar' }));

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(
      'Termina tu sesión o partida antes de borrar esta palabra.',
    );
    expect(api.words).toHaveLength(1);
  });

  it('el filtro "Mis palabras" se guarda en la URL y pide solo las propias', async () => {
    const requests: { path: string; query: Record<string, string> }[] = [];
    setupApi({ initial: [kickoff, onboarding] });
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'GET' && /\/(my-)?words\?/.test(request.url)) {
        const { pathname } = new URL(request.url);
        requests.push({
          path: pathname,
          query: Object.fromEntries(new URL(request.url).searchParams),
        });
      }
    });
    const user = userEvent.setup();
    const { router } = renderPage('/vocabulary?page=2');

    await screen.findByText('Página 2 de 2');
    const origin = screen.getByRole('group', { name: 'Origen' });
    await user.click(within(origin).getByRole('button', { name: 'Mis palabras' }));

    expect(router.state.location.search).toBe('?mine=true');
    expect(await screen.findByText('2 palabras')).toBeInTheDocument();
    expect(requests.at(-1)).toEqual({
      path: '/api/v1/my-words',
      query: { page: '1', pageSize: '20' },
    });
    expect(
      screen.getAllByRole('article').map((card) => card.getAttribute('aria-labelledby')),
    ).toEqual(['word-mine-kickoff', 'word-mine-onboarding']);
    expect(within(origin).getByRole('button', { name: 'Mis palabras' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // Con el filtro de origen, el tema "Mis palabras" no se repite entre los temas.
    expect(
      within(screen.getByRole('group', { name: 'Tema' })).queryByRole('button', {
        name: /^Mis palabras/,
      }),
    ).not.toBeInTheDocument();

    // Elegir un tema quita "Mis palabras" (`/my-words` no filtra por tema).
    await user.click(
      within(screen.getByRole('group', { name: 'Tema' })).getByRole('button', {
        name: /^Reuniones/,
      }),
    );
    expect(router.state.location.search).toBe('?topic=meetings');
    expect(await screen.findByText('3 palabras')).toBeInTheDocument();
    expect(requests.at(-1)?.path).toBe('/api/v1/words');
  });

  it('"Mis palabras" sin ninguna invita a agregar la primera', async () => {
    setupApi();
    const user = userEvent.setup();
    renderPage('/vocabulary?mine=true');

    expect(await screen.findByText('Aún no tienes palabras propias')).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', { name: 'Agregar palabra' });
    expect(buttons).toHaveLength(2);
    await user.click(buttons[1]);
    expect(within(dialog()).getByRole('heading', { name: 'Agregar palabra' })).toBeInTheDocument();
  });
});

describe('TopicPicker con palabras propias', () => {
  const myWordsTopic = { ...MY_WORDS_TOPIC, totalWords: 3, startedWords: 1 };

  it('muestra "Mis palabras" junto a "Todos" y lo cuenta en el total', async () => {
    const onSelect = jest.fn();
    const user = userEvent.setup();
    render(
      <TopicPicker
        label="Tema"
        topics={[...fixtureTopics, myWordsTopic]}
        selected={null}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByRole('button', { name: 'Todos 5 de 29 empezadas' })).toBeInTheDocument();
    const chip = screen.getByRole('button', { name: 'Mis palabras 1 de 3 empezadas' });
    expect(within(screen.getByRole('group', { name: 'General' })).queryByText('Mis palabras')).toBe(
      null,
    );
    await user.click(chip);
    expect(onSelect).toHaveBeenCalledWith('my-words');
  });
});

describe('🔊 en "Mi vocabulario"', () => {
  let tts: SpeechSynthesisMock;
  beforeEach(() => {
    localStorage.clear();
    tts = installSpeechSynthesisMock();
  });
  afterEach(() => uninstallSpeechSynthesisMock());

  it('cada palabra tiene su 🔊 que dice el término', async () => {
    setupApi({ initial: [kickoff] });
    const user = userEvent.setup();
    renderPage();

    const card = await screen.findByRole('article', { name: 'kickoff' });
    await user.click(within(card).getByRole('button', { name: 'Escuchar: kickoff' }));
    expect(tts.current?.text).toBe('kickoff');
  });

  it('sin síntesis de voz no aparece', async () => {
    uninstallSpeechSynthesisMock();
    setupApi({ initial: [kickoff] });
    renderPage();

    const card = await screen.findByRole('article', { name: 'kickoff' });
    expect(within(card).queryByRole('button', { name: /^Escuchar/ })).not.toBeInTheDocument();
  });
});
