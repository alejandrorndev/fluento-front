import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { routes } from '@/app/routes';
import { achievement } from '@/test/fixtures/achievements';
import { dashboardResolver } from '@/test/fixtures/dashboard';
import { A1_LEVELS, A2_LEVELS, ATTEMPT_ID, createGrammarApi } from '@/test/fixtures/grammar';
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

const renderAt = (route: string) => renderWithProviders(null, { route, routes });

function setupApi(options: Parameters<typeof createGrammarApi>[0] = {}) {
  const api = createGrammarApi(options);
  server.use(...api.handlers);
  return api;
}

type User = ReturnType<typeof userEvent.setup>;

const feedback = () => screen.findByRole('region', { name: 'Corrección' });
const toastRegion = () => screen.getByRole('region', { name: 'Avisos' });
const pointsChip = () => screen.getByText(/puntos en este intento/).parentElement!;

/** Abre la práctica de la lección 1, elige con la tecla dada y comprueba. */
async function answerChoice(user: User, key: string) {
  await user.click(await screen.findByRole('button', { name: 'Practicar' }));
  await screen.findByRole('region', { name: 'Completa la frase' });
  await user.keyboard(key);
  await user.click(screen.getByRole('button', { name: 'Comprobar' }));
  await feedback();
  await user.click(screen.getByRole('button', { name: 'Siguiente' }));
  return screen.findByRole('region', { name: 'Ordena la frase' });
}

/** Arma la frase con las fichas dadas, comprueba y pulsa "Ver resultado". */
async function orderAndFinish(user: User, order: HTMLElement, words = ['she', 'is', 'tired']) {
  const pool = within(order).getByRole('group', { name: 'Palabras disponibles' });
  for (const word of words) {
    await user.click(within(pool).getByRole('button', { name: word }));
  }
  await user.click(within(order).getByRole('button', { name: 'Comprobar' }));
  await feedback();
  await user.click(screen.getByRole('button', { name: 'Ver resultado' }));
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

  it('practica ejercicio a ejercicio: guarda y corrige cada respuesta, y al terminar aprueba', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Practicar' }));
    expect(await screen.findByRole('region', { name: 'Completa la frase' })).toBeInTheDocument();
    expect(screen.getByText('1 de 2')).toBeInTheDocument();
    expect(pointsChip()).toHaveTextContent('0 ganados');
    const check = screen.getByRole('button', { name: 'Comprobar' });
    expect(check).toBeDisabled();

    await user.keyboard('1');
    expect(screen.getByRole('button', { name: /am/ })).toHaveAttribute('aria-pressed', 'true');
    await user.click(check);

    // La respuesta se guarda y se corrige al momento, con sus puntos ya ganados.
    let result = await feedback();
    expect(within(result).getByText('¡Correcto!')).toBeInTheDocument();
    expect(mockPlay).toHaveBeenLastCalledWith('correct', { combo: 1 });
    expect(within(result).getByText(/\+5/)).toHaveTextContent('+5 ⭐puntos ganados');
    expect(within(result).getByText('Con I siempre se usa am.')).toBeInTheDocument();
    // La frase completa, con la palabra elegida resaltada, y su traducción, anunciadas con el veredicto.
    const verdict = within(result).getByRole('status');
    const sentence = within(verdict).getByText('am', { selector: 'mark' }).parentElement!;
    expect(sentence).toHaveTextContent('I am a software tester.');
    expect(sentence).toHaveAttribute('lang', 'en');
    expect(verdict).toHaveTextContent('Traducción: Soy probador de software.');
    expect(api.answered).toEqual([{ exerciseId: 'g1', optionId: 'g1-a' }]);
    expect(pointsChip()).toHaveTextContent('5 ganados');
    expect(screen.getByRole('progressbar', { name: 'Ejercicios respondidos' })).toHaveAttribute(
      'aria-valuenow',
      '1',
    );
    await user.click(within(result).getByRole('button', { name: 'Siguiente' }));

    // Ordenar: tocar fichas, quitar una y deshacer.
    const order = await screen.findByRole('region', { name: 'Ordena la frase' });
    const orderCheck = within(order).getByRole('button', { name: 'Comprobar' });
    const pool = () => within(order).getByRole('group', { name: 'Palabras disponibles' });
    await user.click(within(pool()).getByRole('button', { name: 'tired' }));
    await user.click(within(order).getByRole('button', { name: 'Deshacer' }));
    await user.click(within(pool()).getByRole('button', { name: 'she' }));
    await user.click(within(pool()).getByRole('button', { name: 'tired' }));
    await user.click(within(order).getByRole('button', { name: 'Quitar «tired»' }));
    expect(orderCheck).toBeDisabled();
    await user.click(within(pool()).getByRole('button', { name: 'is' }));
    await user.click(within(pool()).getByRole('button', { name: 'tired' }));
    expect(within(order).getByRole('group', { name: 'Tu frase' })).toHaveTextContent('sheistired');
    await user.click(orderCheck);

    result = await feedback();
    expect(within(result).getByText('¡Correcto!')).toBeInTheDocument();
    // `order` sigue igual: la frase armada, sin traducción.
    expect(within(result).getByText('she is tired')).toBeInTheDocument();
    expect(within(result).queryByText(/Traducción/)).not.toBeInTheDocument();
    expect(within(result).queryByText(/.+/, { selector: 'mark' })).not.toBeInTheDocument();
    expect(api.answered[1]).toEqual({ exerciseId: 'g2', wordIds: ['g2-c', 'g2-b', 'g2-a'] });
    expect(mockPlay).toHaveBeenLastCalledWith('correct', { combo: 2 });
    expect(api.submitted).toHaveLength(0);
    await user.click(within(result).getByRole('button', { name: 'Ver resultado' }));

    expect(await screen.findByRole('heading', { name: '¡Lección aprobada!' })).toBeInTheDocument();
    // Sin ningún fallo: `perfect`, una sola vez.
    expect(mockPlay).toHaveBeenLastCalledWith('perfect');
    expect(mockPlay.mock.calls.filter(([name]) => name === 'perfect')).toHaveLength(1);
    // Terminar no reenvía las respuestas: ya están guardadas.
    expect(api.submitted).toEqual([{}]);
    expect(screen.getByRole('status')).toHaveTextContent('Desbloqueaste: Artículos a / an / the');
    // 5 + 5 por los aciertos (ya sumados) + 20 de bono por aprobarla por primera vez.
    expect(screen.getByText('Puntos ganados').nextSibling).toHaveTextContent('30');
    expect(api.totalPoints()).toBe(450);
    expect(screen.getByRole('link', { name: /Siguiente lección/ })).toHaveAttribute(
      'href',
      '/grammar/articles',
    );
  });

  it('no aprobado: cada fallo muestra al momento la respuesta correcta y la explicación', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Practicar' }));
    await screen.findByRole('region', { name: 'Completa la frase' });
    await user.keyboard('2');
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));

    const result = await feedback();
    expect(within(result).getByText('¡Casi!')).toBeInTheDocument();
    expect(mockPlay).toHaveBeenLastCalledWith('incorrect');
    expect(within(result).getByText(/Respuesta correcta/)).toHaveTextContent(
      'Respuesta correcta: am',
    );
    expect(within(result).getByText(/Tu respuesta/)).toHaveTextContent('Tu respuesta: is');
    // También la frase completa con la respuesta correcta y su traducción.
    const verdict = within(result).getByRole('status');
    expect(within(verdict).getByText('am', { selector: 'mark' }).parentElement).toHaveTextContent(
      'I am a software tester.',
    );
    expect(verdict).toHaveTextContent('Traducción: Soy probador de software.');
    expect(within(result).getByText('Con I siempre se usa am.')).toBeInTheDocument();
    expect(within(result).queryByText(/\+\d/)).not.toBeInTheDocument();
    expect(pointsChip()).toHaveTextContent('0 ganados');
    await user.click(within(result).getByRole('button', { name: 'Siguiente' }));
    await orderAndFinish(user, await screen.findByRole('region', { name: 'Ordena la frase' }));

    expect(await screen.findByRole('heading', { name: 'Aún no la apruebas' })).toBeInTheDocument();
    // El fallo reinició el combo; con un fallo el final es `complete`.
    expect(mockPlay).toHaveBeenCalledWith('correct', { combo: 1 });
    expect(mockPlay).toHaveBeenLastCalledWith('complete');
    const wrong = screen.getByRole('listitem', { name: 'Ejercicio 1: incorrecto' });
    expect(wrong).toHaveTextContent('Tu respuesta: is');
    expect(wrong).toHaveTextContent('Correcta: am');
    expect(wrong).toHaveTextContent('Con I siempre se usa am.');
    expect(screen.getByRole('listitem', { name: 'Ejercicio 2: correcto' })).toBeInTheDocument();
    expect(screen.getByText('Puntos ganados').nextSibling).toHaveTextContent('5');
    expect(screen.queryByText(/Desbloqueaste/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Siguiente lección/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Repetir' }));
    expect(await screen.findByRole('region', { name: 'Completa la frase' })).toBeInTheDocument();
    expect(pointsChip()).toHaveTextContent('0 ganados');
  });

  it('sin `translationEs` (intento antiguo) muestra la frase completa pero no la traducción', async () => {
    setupApi({ translation: null });
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Practicar' }));
    await screen.findByRole('region', { name: 'Completa la frase' });
    await user.keyboard('1');
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));

    const result = await feedback();
    expect(within(result).getByText('¡Correcto!')).toBeInTheDocument();
    expect(within(result).getByText('am', { selector: 'mark' }).parentElement).toHaveTextContent(
      'I am a software tester.',
    );
    expect(within(result).queryByText(/Traducción/)).not.toBeInTheDocument();
    expect(within(result).getByRole('button', { name: 'Siguiente' })).toBeInTheDocument();
  });

  it('la primera respuesta del día avisa la racha y el bono diario', async () => {
    setupApi({ studiedToday: false });
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Practicar' }));
    await screen.findByRole('region', { name: 'Completa la frase' });
    await user.keyboard('2'); // aunque falle, practicar cuenta para la racha
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    await feedback();

    expect(within(toastRegion()).getByRole('status')).toHaveTextContent(
      '¡Racha de 5 días! +30 bono diario',
    );
  });

  it('arma la frase de `order` solo con el teclado', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Practicar' }));
    await screen.findByRole('region', { name: 'Completa la frase' });
    await user.keyboard('1'); // elige "am" y el foco pasa a "Comprobar" (en el próximo frame)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Comprobar' })).toHaveFocus());
    await user.keyboard('{Enter}');
    // La corrección deja el foco en "Siguiente".
    await feedback();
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

    // La reserva quedó vacía: el foco pasa a "Comprobar".
    const check = within(order).getByRole('button', { name: 'Comprobar' });
    expect(check).toBeEnabled();
    await waitFor(() => expect(check).toHaveFocus());
    await user.keyboard('{Enter}');
    await feedback();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Ver resultado' })).toHaveFocus(),
    );
    await user.keyboard('{Enter}');

    const heading = await screen.findByRole('heading', { name: '¡Lección aprobada!' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(api.answered[1]).toEqual({ exerciseId: 'g2', wordIds: ['g2-c', 'g2-b', 'g2-a'] });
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

  it('409: si el intento ya se había terminado, avisa y deja empezar otro', async () => {
    const api = setupApi({ alreadySubmitted: true });
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');
    await orderAndFinish(user, await answerChoice(user, '1'));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Este intento ya se había terminado.');
    expect(screen.queryByRole('region', { name: 'Corrección' })).not.toBeInTheDocument();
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

    await orderAndFinish(user, await answerChoice(user, '1'));

    expect(await screen.findByRole('heading', { name: '¡Lección aprobada!' })).toBeInTheDocument();
    // Bajo el h2 del resultado, el título de los logros es un h3.
    expect(screen.getByRole('heading', { level: 3, name: '¡Logro desbloqueado!' })).toBeVisible();
    const cards = screen.getByRole('region', { name: '¡Logro desbloqueado!' });
    expect(within(cards).getByText('Gramático I')).toBeInTheDocument();
    expect(within(cards).getByText('Aprueba tu primera lección de gramática.')).toBeInTheDocument();
    // Un solo aviso: `progress.newAchievements` y `newAchievements` son el mismo logro.
    const toasts = within(toastRegion()).getAllByRole('status');
    expect(toasts).toHaveLength(1);
    expect(toasts[0]).toHaveTextContent(/¡Logro desbloqueado!\s*Gramático I/);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['achievements'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
  });

  it('sin logros nuevos el resultado no muestra tarjetas ni avisos', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await orderAndFinish(user, await answerChoice(user, '2'));

    expect(await screen.findByRole('heading', { name: 'Aún no la apruebas' })).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: /Logros? desbloqueados?/ }),
    ).not.toBeInTheDocument();
    const toasts = screen.getByRole('region', { name: 'Avisos' });
    expect(within(toasts).queryByRole('status')).not.toBeInTheDocument();
  });

  it('"Continuar" retoma el intento a medias con lo ya respondido y sus puntos', async () => {
    const api = setupApi({ openAttemptAnswers: [{ exerciseId: 'g1', optionId: 'g1-a' }] });
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    expect(
      await screen.findByText(
        'Tienes un intento a medias: lo que respondiste y sus puntos ya están guardados.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Practicar' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    // Sigue en el segundo ejercicio, sin volver a preguntar el primero.
    const order = await screen.findByRole('region', { name: 'Ordena la frase' });
    expect(api.fetched).toEqual([ATTEMPT_ID]);
    expect(api.started()).toBe(1);
    expect(screen.getByText('2 de 2')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Ejercicios respondidos' })).toHaveAttribute(
      'aria-valuenow',
      '1',
    );
    expect(pointsChip()).toHaveTextContent('5 ganados');

    await orderAndFinish(user, order);
    expect(await screen.findByRole('heading', { name: '¡Lección aprobada!' })).toBeInTheDocument();
    expect(api.answered).toEqual([{ exerciseId: 'g2', wordIds: ['g2-c', 'g2-b', 'g2-a'] }]);
    expect(screen.getByText('Puntos ganados').nextSibling).toHaveTextContent('30');
  });

  it('con todo respondido, "Continuar" muestra la última corrección y "Ver resultado"', async () => {
    setupApi({
      openAttemptAnswers: [
        { exerciseId: 'g1', optionId: 'g1-b' },
        { exerciseId: 'g2', wordIds: ['g2-c', 'g2-b', 'g2-a'] },
      ],
    });
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Continuar' }));

    const result = await feedback();
    expect(within(result).getByText('¡Correcto!')).toBeInTheDocument();
    // Retomada: sus puntos ya estaban sumados, no se vuelven a mostrar como nuevos.
    expect(within(result).queryByText(/\+\d/)).not.toBeInTheDocument();
    await user.click(within(result).getByRole('button', { name: 'Ver resultado' }));
    expect(await screen.findByRole('heading', { name: 'Aún no la apruebas' })).toBeInTheDocument();
  });

  it('el camino marca la lección con un intento a medias', async () => {
    setupApi({ openAttemptAnswers: [{ exerciseId: 'g1', optionId: 'g1-a' }] });
    renderAt('/grammar');

    expect(await screen.findByRole('link', { name: /El verbo to be/ })).toHaveTextContent(
      'Intento a medias · Continuar',
    );
  });

  it('si el ejercicio ya se respondió en otra pestaña, vuelve a traer el intento y sigue', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Practicar' }));
    await screen.findByRole('region', { name: 'Completa la frase' });
    api.answerElsewhere({ exerciseId: 'g1', optionId: 'g1-a' });
    await user.keyboard('1');
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));

    expect(await screen.findByRole('region', { name: 'Ordena la frase' })).toBeInTheDocument();
    expect(api.fetched).toEqual([ATTEMPT_ID]);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('un error al comprobar deja la respuesta y permite reintentar', async () => {
    const api = setupApi();
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');
    await user.click(await screen.findByRole('button', { name: 'Practicar' }));
    await screen.findByRole('region', { name: 'Completa la frase' });
    server.use(
      http.post(apiUrl('/grammar/attempts/:id/answers'), () => HttpResponse.error(), {
        once: true,
      }),
    );

    await user.keyboard('1');
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    const alert = await screen.findByRole('alert');
    expect(screen.getByRole('button', { name: /am/ })).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));
    expect(await feedback()).toHaveTextContent('¡Correcto!');
    expect(api.answered).toEqual([{ exerciseId: 'g1', optionId: 'g1-a' }]);
  });

  it('una lección que no existe muestra el aviso', async () => {
    setupApi();
    renderAt('/grammar/no-existe');
    expect(
      await screen.findByRole('heading', { name: 'No encontramos esta lección' }),
    ).toBeInTheDocument();
  });

  it('las lecciones de niveles anteriores salen en "Repaso", abiertas, antes del camino', async () => {
    setupApi({ levels: A2_LEVELS });
    renderAt('/grammar');

    const review = await screen.findByRole('region', { name: /Repaso/ });
    expect(review).toHaveTextContent('opcionales');
    // Repaso abierta aunque por secuencia estaría bloqueada.
    expect(within(review).getByRole('link', { name: /Presente simple/ })).toHaveAttribute(
      'href',
      '/grammar/present-simple',
    );
    expect(within(review).getAllByRole('link')).toHaveLength(4);
    expect(screen.queryByRole('heading', { name: /A1/ })).not.toBeInTheDocument();
    const a2 = screen.getByRole('region', { name: /A2/ });
    expect(review.compareDocumentPosition(a2) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('una lección de reto lleva "🔥 Reto"', async () => {
    setupApi({ levels: A2_LEVELS });
    renderAt('/grammar');

    const modals = await screen.findByRole('group', { name: /Lección 9: Can, should/ });
    expect(modals).toHaveTextContent('Reto');
  });

  it('una lección bloqueada por nivel muestra el candado y no es un enlace', async () => {
    // Usuario A1: la lección B1 se abre (como reto) al llegar a A2.
    setupApi({ levels: A1_LEVELS });
    renderAt('/grammar');

    const locked = await screen.findByRole('group', {
      name: 'Lección 10: Presente perfecto. Se desbloquea al llegar a A2 en tu nivel de inglés.',
    });
    expect(locked).toHaveAttribute('aria-disabled', 'true');
    expect(locked).toHaveTextContent('Se desbloquea al llegar a A2');
    expect(screen.queryByRole('link', { name: /Presente perfecto/ })).not.toBeInTheDocument();
  });

  it('el detalle de una lección bloqueada por nivel (200) muestra el candado y "Ver mi nivel"', async () => {
    setupApi({ levels: A1_LEVELS });
    renderAt('/grammar/present-perfect');

    // El mismo nivel que en la lista.
    expect(
      await screen.findByRole('heading', { name: 'Se desbloquea al llegar a A2' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver mi nivel' })).toHaveAttribute('href', '/settings');
    expect(screen.queryByText('Esta lección está bloqueada')).not.toBeInTheDocument();
  });

  it('bloqueada por nivel con un intento abierto deja continuarlo', async () => {
    const api = setupApi({
      levels: { 'verb-to-be': { levelState: 'locked', review: false } },
      openAttemptAnswers: [{ exerciseId: 'g1', optionId: 'g1-a' }],
    });
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Continuar' }));
    expect(screen.queryByText(/Se desbloquea al llegar/)).not.toBeInTheDocument();
    await waitFor(() => expect(api.fetched).toEqual([ATTEMPT_ID]));
  });

  it('403 CONTENT_LEVEL_LOCKED al practicar muestra el candado y "Ver mi nivel"', async () => {
    setupApi({ startLevelLocked: true });
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Practicar' }));
    expect(
      await screen.findByRole('heading', { name: 'Se desbloquea al llegar a B1' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver mi nivel' })).toHaveAttribute('href', '/settings');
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

describe('pista de gramática tras varios fallos', () => {
  const tip = () => screen.queryByRole('note', { name: 'Pista' });

  it('sin pista con 2 fallos; tras el 3.º, el ejercicio siguiente trae la regla y un ejemplo de la lección', async () => {
    setupApi({
      extraChoices: 3,
      // Dos fallos ya guardados en el intento abierto: al retomar cuentan.
      openAttemptAnswers: [
        { exerciseId: 'g1', optionId: 'g1-b' },
        { exerciseId: 'g2', wordIds: ['g2-a', 'g2-b', 'g2-c'] },
      ],
    });
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Continuar' }));
    expect(await screen.findByRole('region', { name: 'Completa la frase' })).toBeInTheDocument();
    expect(screen.getByText('3 de 5')).toBeInTheDocument();
    expect(tip()).not.toBeInTheDocument();

    // 3.er fallo.
    await user.keyboard('2');
    await user.click(screen.getByRole('button', { name: 'Comprobar' }));
    await feedback();
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    const exercise = await screen.findByRole('region', { name: 'Completa la frase' });
    expect(screen.getByText('4 de 5')).toBeInTheDocument();
    const note = within(exercise).getByRole('note', { name: 'Pista' });
    expect(note).toHaveTextContent('El verbo to be significa ser o estar.');
    expect(note).toHaveTextContent('She is a developer.');
    expect(note).toHaveTextContent('Ella es desarrolladora.');
    expect(within(note).getByText('is', { selector: 'mark' })).toBeInTheDocument();
    expect(note).not.toHaveTextContent('{{');
    // Nunca la explicación del ejercicio, que delataría la respuesta.
    expect(note).not.toHaveTextContent('Con I siempre se usa am.');
  });

  it('un intento sin fallos no muestra pista', async () => {
    setupApi();
    const user = userEvent.setup();
    renderAt('/grammar/verb-to-be');

    await user.click(await screen.findByRole('button', { name: 'Practicar' }));
    expect(await screen.findByRole('region', { name: 'Completa la frase' })).toBeInTheDocument();
    expect(tip()).not.toBeInTheDocument();
  });
});
