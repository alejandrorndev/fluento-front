import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { routes } from '@/app/routes';
import { achievement } from '@/test/fixtures/achievements';
import { dashboardResolver } from '@/test/fixtures/dashboard';
import { createGrammarApi } from '@/test/fixtures/grammar';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import {
  installSpeechSynthesisMock,
  uninstallSpeechSynthesisMock,
  type SpeechSynthesisMock,
} from '@/test/speech-mocks';

const renderAt = (route: string) => renderWithProviders(null, { route, routes });

function setupApi(options: Parameters<typeof createGrammarApi>[0] = {}) {
  const api = createGrammarApi(options);
  server.use(...api.handlers);
  return api;
}

type User = ReturnType<typeof userEvent.setup>;

/** Abre la práctica de la lección 1 y responde el `choice` con la tecla dada. */
async function answerChoice(user: User, key: string) {
  await user.click(await screen.findByRole('button', { name: 'Practicar' }));
  await screen.findByRole('region', { name: 'Completa la frase' });
  await user.keyboard(key);
  await user.click(screen.getByRole('button', { name: 'Siguiente' }));
  return screen.findByRole('region', { name: 'Ordena la frase' });
}

describe('gramática', () => {
  it('el camino muestra las lecciones por nivel con su estado', async () => {
    setupApi({ passed: 1 });
    renderAt('/grammar');

    expect(await screen.findByRole('heading', { name: /A1/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /B1/ })).toBeInTheDocument();
    expect(screen.getByText('1 de 12 aprobadas')).toBeInTheDocument();

    const passed = screen.getByRole('link', { name: /El verbo to be/ });
    expect(passed).toHaveAttribute('href', '/grammar/verb-to-be');
    expect(passed).toHaveTextContent('Mejor: 10/2');
    expect(screen.getByRole('link', { name: /Artículos/ })).toHaveTextContent('Disponible');
  });

  it('una lección bloqueada no es un enlace: no se puede abrir ni enfocar con Tab', async () => {
    setupApi({ passed: 1 });
    renderAt('/grammar');

    const locked = await screen.findByRole('group', {
      name: 'Lección 3: Presente simple. Bloqueada: aprueba la lección anterior.',
    });
    expect(locked.tagName).not.toBe('A');
    expect(locked).not.toHaveAttribute('href');
    expect(locked).not.toHaveAttribute('tabindex');
    expect(locked.querySelector('a, button')).toBeNull();
    expect(locked).toHaveTextContent('Aprueba la lección anterior');
    expect(screen.queryByRole('link', { name: /Presente simple/ })).not.toBeInTheDocument();
    // Solo las dos abiertas (aprobada y disponible) son enlaces del camino.
    const pathLinks = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('href')?.startsWith('/grammar/'));
    expect(pathLinks.map((link) => link.getAttribute('href'))).toEqual([
      '/grammar/verb-to-be',
      '/grammar/articles',
    ]);
  });

  it('la lección muestra explicación, tabla y ejemplos con la parte clave resaltada', async () => {
    setupApi();
    renderAt('/grammar/verb-to-be');

    expect(await screen.findByRole('heading', { name: 'El verbo to be' })).toBeInTheDocument();
    expect(screen.getByText('El verbo to be significa ser o estar.')).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Tabla' });
    expect(within(table).getAllByRole('columnheader')).toHaveLength(3);
    expect(within(table).getByRole('rowheader', { name: 'I' })).toBeInTheDocument();
    const mark = screen.getByText('is', { selector: 'mark' });
    expect(mark.closest('p')).toHaveTextContent('She is a developer.');
    expect(screen.getByRole('button', { name: 'Practicar' })).toBeInTheDocument();
  });

  it('una lección bloqueada muestra el aviso', async () => {
    setupApi();
    renderAt('/grammar/articles');
    expect(
      await screen.findByRole('heading', { name: 'Esta lección está bloqueada' }),
    ).toBeInTheDocument();
  });

  it('practica, envía todo junto, aprueba y desbloquea la siguiente', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Practicar' }));
    expect(await screen.findByRole('region', { name: 'Completa la frase' })).toBeInTheDocument();
    expect(screen.getByText('1 de 2')).toBeInTheDocument();
    const next = screen.getByRole('button', { name: 'Siguiente' });
    expect(next).toBeDisabled();

    await user.keyboard('1');
    expect(screen.getByRole('button', { name: /am/ })).toHaveAttribute('aria-pressed', 'true');
    await user.click(next);

    // Ordenar: tocar fichas, quitar una y deshacer.
    const order = await screen.findByRole('region', { name: 'Ordena la frase' });
    const finish = within(order).getByRole('button', { name: 'Terminar y ver resultado' });
    const pool = () => within(order).getByRole('group', { name: 'Palabras disponibles' });
    await user.click(within(pool()).getByRole('button', { name: 'tired' }));
    await user.click(within(order).getByRole('button', { name: 'Deshacer' }));
    await user.click(within(pool()).getByRole('button', { name: 'she' }));
    await user.click(within(pool()).getByRole('button', { name: 'tired' }));
    await user.click(within(order).getByRole('button', { name: 'Quitar «tired»' }));
    expect(finish).toBeDisabled();
    await user.click(within(pool()).getByRole('button', { name: 'is' }));
    await user.click(within(pool()).getByRole('button', { name: 'tired' }));
    expect(within(order).getByRole('group', { name: 'Tu frase' })).toHaveTextContent('sheistired');
    expect(api.submitted).toHaveLength(0);
    await user.click(finish);

    expect(await screen.findByRole('heading', { name: '¡Lección aprobada!' })).toBeInTheDocument();
    expect(api.submitted).toEqual([
      {
        answers: [
          { exerciseId: 'g1', optionId: 'g1-a' },
          { exerciseId: 'g2', wordIds: ['g2-c', 'g2-b', 'g2-a'] },
        ],
      },
    ]);
    expect(screen.getByRole('status')).toHaveTextContent('Desbloqueaste: Artículos a / an / the');
    expect(screen.getByText('30')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Siguiente lección/ })).toHaveAttribute(
      'href',
      '/grammar/articles',
    );
  });

  it('no aprobado: muestra la respuesta correcta y la explicación de cada fallo', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Practicar' }));
    await screen.findByRole('region', { name: 'Completa la frase' });
    await user.keyboard('2');
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    const order = await screen.findByRole('region', { name: 'Ordena la frase' });
    for (const word of ['she', 'is', 'tired']) {
      await user.click(within(order).getByRole('button', { name: word }));
    }
    await user.click(within(order).getByRole('button', { name: 'Terminar y ver resultado' }));

    expect(await screen.findByRole('heading', { name: 'Aún no la apruebas' })).toBeInTheDocument();
    const wrong = screen.getByRole('listitem', { name: 'Ejercicio 1: incorrecto' });
    expect(wrong).toHaveTextContent('Tu respuesta: is');
    expect(wrong).toHaveTextContent('Correcta: am');
    expect(wrong).toHaveTextContent('Con I siempre se usa am.');
    expect(screen.getByRole('listitem', { name: 'Ejercicio 2: correcto' })).toBeInTheDocument();
    expect(screen.queryByText(/Desbloqueaste/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Siguiente lección/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Repetir' }));
    expect(await screen.findByRole('region', { name: 'Completa la frase' })).toBeInTheDocument();
  });

  it('arma la frase de `order` solo con el teclado', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Practicar' }));
    await screen.findByRole('region', { name: 'Completa la frase' });
    await user.keyboard('1'); // elige "am" y el foco pasa a "Siguiente" (en el próximo frame)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Siguiente' })).toHaveFocus());
    await user.keyboard('{Enter}');

    const order = await screen.findByRole('region', { name: 'Ordena la frase' });
    await waitFor(() => expect(order).toHaveFocus());
    const pool = within(order).getByRole('group', { name: 'Palabras disponibles' });
    const sentence = within(order).getByRole('group', { name: 'Tu frase' });
    const live = () => within(order).getByText(/^Tu frase/);
    expect(live()).toHaveTextContent('Tu frase está vacía');

    // Fichas barajadas: tired, is, she. Tab llega a la primera ficha de la reserva.
    await user.tab();
    expect(within(pool).getByRole('button', { name: 'tired' })).toHaveFocus();
    await user.tab();
    await user.tab();
    expect(within(pool).getByRole('button', { name: 'she' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(sentence).toHaveTextContent('she');
    // El foco se queda en la reserva (la ficha vecina) para seguir eligiendo.
    await waitFor(() => expect(within(pool).getByRole('button', { name: 'is' })).toHaveFocus());
    await user.keyboard('{Enter}');
    await waitFor(() => expect(within(pool).getByRole('button', { name: 'tired' })).toHaveFocus());
    await user.keyboard(' ');
    expect(live()).toHaveTextContent('Tu frase: she is tired');

    // La reserva quedó vacía: el foco pasa a "Terminar y ver resultado".
    const finish = within(order).getByRole('button', { name: 'Terminar y ver resultado' });
    expect(finish).toBeEnabled();
    await waitFor(() => expect(finish).toHaveFocus());
    await user.keyboard('{Enter}');

    const heading = await screen.findByRole('heading', { name: '¡Lección aprobada!' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(api.submitted[0]?.answers[1]).toEqual({
      exerciseId: 'g2',
      wordIds: ['g2-c', 'g2-b', 'g2-a'],
    });
  });

  it('quitar una ficha con el teclado devuelve el foco a la frase', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');
    const order = await answerChoice(user, '1');
    const sentence = within(order).getByRole('group', { name: 'Tu frase' });

    await user.tab(); // "tired"
    await user.keyboard('{Enter}'); // pone "tired"; foco en "is"
    await user.keyboard('{Enter}'); // pone "is"; foco en "she"
    // Shift+Tab vuelve a la frase: "Quitar «is»".
    await user.tab({ shift: true });
    expect(within(sentence).getByRole('button', { name: 'Quitar «is»' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(sentence).toHaveTextContent('tired');
    expect(within(sentence).getByRole('button', { name: 'Quitar «tired»' })).toHaveFocus();
  });

  it('409: si el intento ya se había enviado, avisa y deja empezar otro', async () => {
    const api = setupApi({ alreadySubmitted: true });
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');
    const order = await answerChoice(user, '1');
    for (const word of ['she', 'is', 'tired']) {
      await user.click(within(order).getByRole('button', { name: word }));
    }
    await user.click(within(order).getByRole('button', { name: 'Terminar y ver resultado' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Este intento ya se había enviado.');
    expect(screen.queryByRole('region', { name: 'Ordena la frase' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /aprobada|apruebas/ })).not.toBeInTheDocument();
    expect(api.started()).toBe(1);

    await user.click(within(alert).getByRole('button', { name: 'Repetir' }));
    expect(await screen.findByRole('region', { name: 'Completa la frase' })).toBeInTheDocument();
    expect(screen.getByText('1 de 2')).toBeInTheDocument();
    expect(api.started()).toBe(2);
  });

  it('el resultado avisa los logros ganados y muestra sus tarjetas', async () => {
    setupApi({ newAchievements: [achievement('grammar-first')] });
    const user = userEvent.setup();
    const { queryClient } = renderAt('/grammar/verb-to-be');
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    const order = await answerChoice(user, '1');
    const pool = within(order).getByRole('group', { name: 'Palabras disponibles' });
    for (const word of ['she', 'is', 'tired']) {
      await user.click(within(pool).getByRole('button', { name: word }));
    }
    await user.click(within(order).getByRole('button', { name: 'Terminar y ver resultado' }));

    expect(await screen.findByRole('heading', { name: '¡Lección aprobada!' })).toBeInTheDocument();
    // Bajo el h2 del resultado, el título de los logros es un h3.
    expect(screen.getByRole('heading', { level: 3, name: '¡Logro desbloqueado!' })).toBeVisible();
    const cards = screen.getByRole('region', { name: '¡Logro desbloqueado!' });
    expect(within(cards).getByText('Gramático I')).toBeInTheDocument();
    expect(within(cards).getByText('Aprueba tu primera lección de gramática.')).toBeInTheDocument();
    const toasts = screen.getByRole('region', { name: 'Avisos' });
    expect(within(toasts).getByRole('status')).toHaveTextContent(
      /¡Logro desbloqueado!\s*Gramático I/,
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['achievements'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
  });

  it('sin logros nuevos el resultado no muestra tarjetas ni avisos', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    const order = await answerChoice(user, '2');
    const pool = within(order).getByRole('group', { name: 'Palabras disponibles' });
    for (const word of ['she', 'is', 'tired']) {
      await user.click(within(pool).getByRole('button', { name: word }));
    }
    await user.click(within(order).getByRole('button', { name: 'Terminar y ver resultado' }));

    expect(await screen.findByRole('heading', { name: 'Aún no la apruebas' })).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: /Logros? desbloqueados?/ }),
    ).not.toBeInTheDocument();
    const toasts = screen.getByRole('region', { name: 'Avisos' });
    expect(within(toasts).queryByRole('status')).not.toBeInTheDocument();
  });

  it('una lección que no existe muestra el aviso', async () => {
    setupApi();
    renderAt('/grammar/no-existe');
    expect(
      await screen.findByRole('heading', { name: 'No encontramos esta lección' }),
    ).toBeInTheDocument();
  });

  it('el panel muestra la tarjeta con la próxima lección y el progreso', async () => {
    setupApi({ passed: 1 });
    renderAt('/');

    const card = (await screen.findByRole('heading', { name: 'Gramática' })).closest('section')!;
    expect(within(card).getByText('Artículos a / an / the')).toBeInTheDocument();
    expect(within(card).getByRole('progressbar', { name: 'Lecciones aprobadas' })).toHaveAttribute(
      'aria-valuenow',
      '1',
    );
    expect(
      within(card).getByRole('link', { name: 'Ir a la lección: Artículos a / an / the' }),
    ).toHaveTextContent('Continuar');
    expect(
      within(card).getByRole('link', { name: 'Ir a la lección: Artículos a / an / the' }),
    ).toHaveAttribute('href', '/grammar/articles');
  });

  it('el panel invita a empezar cuando no hay ninguna aprobada', async () => {
    server.use(
      http.get(
        apiUrl('/dashboard'),
        dashboardResolver({
          grammar: {
            nextLesson: { slug: 'verb-to-be', title: 'El verbo to be', cefrLevel: 'A1', order: 1 },
            passed: 0,
            total: 12,
          },
        }),
      ),
    );
    renderAt('/');

    const card = (await screen.findByRole('heading', { name: 'Gramática' })).closest('section')!;
    expect(card).toHaveTextContent('Empieza por · Lección 1 · A1');
    expect(
      within(card).getByRole('link', { name: 'Ir a la lección: El verbo to be' }),
    ).toHaveTextContent('Empezar');
  });

  it('con todas aprobadas, el panel lo celebra y enlaza al camino', async () => {
    server.use(
      http.get(
        apiUrl('/dashboard'),
        dashboardResolver({ grammar: { nextLesson: null, passed: 12, total: 12 } }),
      ),
    );
    renderAt('/');

    const card = (await screen.findByRole('heading', { name: 'Gramática' })).closest('section')!;
    expect(card).toHaveTextContent('¡Aprobaste todas las lecciones!');
    expect(within(card).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '12');
    expect(within(card).getByRole('link', { name: 'Ver lecciones' })).toHaveAttribute(
      'href',
      '/grammar',
    );
  });

  it('Gramática está en la navegación', async () => {
    setupApi();
    const user = userEvent.setup();
    const { router } = renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    await user.click(within(nav).getByRole('link', { name: 'Gramática' }));
    expect(router.state.location.pathname).toBe('/grammar');
    expect(await screen.findByText('0 de 12 aprobadas')).toBeInTheDocument();
  });
});

describe('gramática: 🔊', () => {
  let tts: SpeechSynthesisMock;
  beforeEach(() => {
    localStorage.clear();
    tts = installSpeechSynthesisMock();
  });
  afterEach(() => uninstallSpeechSynthesisMock());

  it('cada ejemplo se puede oír, sin los marcadores; la práctica no lo trae', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Escuchar: She is a developer.' }));
    expect(tts.current?.text).toBe('She is a developer.');

    // En los ejercicios oír la frase podría dar la respuesta: no hay 🔊.
    await user.click(screen.getByRole('button', { name: 'Practicar' }));
    await screen.findByRole('region', { name: 'Completa la frase' });
    expect(screen.queryAllByRole('button', { name: /^Escuchar/ })).toHaveLength(0);
  });
});
