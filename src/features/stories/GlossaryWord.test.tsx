import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { achievement } from '@/test/fixtures/achievements';
import { createMyWordsApi, ownWord } from '@/test/fixtures/my-words';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { GlossaryWord } from './GlossaryWord';

function setupApi(options: Parameters<typeof createMyWordsApi>[0] = {}) {
  const api = createMyWordsApi(options);
  server.use(...api.handlers);
  return api;
}

const renderWord = () =>
  renderWithProviders(
    <div>
      <p lang="en">
        I take the{' '}
        <GlossaryWord
          term="train"
          meaningEs="tren"
          partOfSpeech="noun"
          exampleEn="I take the train to work."
          cefrLevel="A1"
        />{' '}
        to work.
      </p>
      <button type="button">Fuera</button>
    </div>,
  );

const word = () => screen.getByRole('button', { name: 'train: ver traducción' });
const popover = () => screen.getByRole('dialog', { name: 'train' });
const addButton = () => within(popover()).getByRole('button', { name: 'Agregar a mis palabras' });

describe('GlossaryWord', () => {
  it('abre con clic y muestra la traducción y el tipo de palabra en español', async () => {
    const user = userEvent.setup();
    renderWord();

    expect(word()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(word());
    expect(word()).toHaveAttribute('aria-expanded', 'true');
    expect(popover()).toHaveFocus();
    expect(within(popover()).getByText('tren')).toBeInTheDocument();
    expect(within(popover()).getByText('sustantivo')).toBeInTheDocument();
    expect(addButton()).toBeEnabled();
  });

  it('se cierra con Escape y el foco vuelve a la palabra', async () => {
    const user = userEvent.setup();
    renderWord();

    word().focus();
    await user.keyboard('{Enter}');
    expect(popover()).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(word()).toHaveFocus();
    expect(word()).toHaveAttribute('aria-expanded', 'false');
  });

  it('abre con Espacio, se cierra al tocar fuera y con "Cerrar" devuelve el foco', async () => {
    const user = userEvent.setup();
    renderWord();

    word().focus();
    await user.keyboard(' ');
    expect(popover()).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Fuera' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(word());
    await user.click(within(popover()).getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(word()).toHaveFocus();
  });

  it('agrega la palabra, lo confirma y avisa del logro desbloqueado', async () => {
    const api = setupApi({ newAchievements: [achievement('own-words-5')] });
    // Retiene la petición hasta comprobar el estado pendiente; luego sigue al handler del fixture.
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    server.use(http.post(apiUrl('/my-words'), () => gate));
    const user = userEvent.setup();
    renderWord();

    await user.click(word());
    await user.click(addButton());
    // Mientras se envía, el botón queda deshabilitado.
    expect(within(popover()).getByRole('button', { name: 'Agregando…' })).toBeDisabled();
    release();

    expect(await within(popover()).findByText('Agregada a tu vocabulario ✓')).toBeInTheDocument();
    expect(
      within(popover()).queryByRole('button', { name: /Agregar a mis palabras/ }),
    ).not.toBeInTheDocument();
    expect(api.creates).toEqual([
      expect.objectContaining({ term: 'train', meaningEs: 'tren', partOfSpeech: 'noun' }),
    ]);
    const toasts = screen.getByRole('region', { name: 'Avisos' });
    expect(within(toasts).getByRole('status')).toHaveTextContent(
      /¡Logro desbloqueado!\s*Mi diccionario/,
    );
  });

  it('si ya la tiene, avisa que ya está en su vocabulario', async () => {
    setupApi({ initial: [ownWord({ id: 'mine-train', term: 'Train', meaningEs: 'tren' })] });
    const user = userEvent.setup();
    renderWord();

    await user.click(word());
    await user.click(addButton());

    expect(await within(popover()).findByText('Ya está en tu vocabulario')).toBeInTheDocument();
    expect(within(popover()).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('al llegar al límite de palabras propias lo explica', async () => {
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
    const user = userEvent.setup();
    renderWord();

    await user.click(word());
    await user.click(addButton());

    expect(
      await within(popover()).findByText(/Llegaste al máximo de palabras propias/),
    ).toBeInTheDocument();
    expect(within(popover()).queryByRole('button', { name: /Agregar|Reintentar/ })).toBeNull();
  });

  it('ante otro error permite reintentar', async () => {
    const api = setupApi();
    server.use(
      http.post(
        apiUrl('/my-words'),
        () =>
          HttpResponse.json(
            { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Error inesperado.' },
            { status: 500 },
          ),
        { once: true },
      ),
    );
    const user = userEvent.setup();
    renderWord();

    await user.click(word());
    await user.click(addButton());

    expect(await within(popover()).findByRole('alert')).toHaveTextContent(
      'No pudimos agregar la palabra',
    );
    await user.click(within(popover()).getByRole('button', { name: 'Reintentar' }));

    expect(await within(popover()).findByText('Agregada a tu vocabulario ✓')).toBeInTheDocument();
    await waitFor(() => expect(within(popover()).queryByRole('alert')).not.toBeInTheDocument());
    expect(api.creates).toHaveLength(1);
  });
});
