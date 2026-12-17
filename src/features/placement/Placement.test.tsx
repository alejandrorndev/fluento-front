import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { registeredMe } from '@/test/fixtures/auth';
import {
  createPlacementApi,
  LISTENING_AUDIO,
  PLACEMENT_ATTEMPT_ID,
  placementResult,
} from '@/test/fixtures/placement';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import {
  installSpeechSynthesisMock,
  uninstallSpeechSynthesisMock,
  type SpeechSynthesisMock,
} from '@/test/speech-mocks';
import { PlacementAttemptPage, PlacementPage } from './index';

jest.mock('@/shared/sound', () => ({
  useSound: () => () => {},
  playSound: () => {},
  suppressSounds: () => () => {},
}));

const routes = [
  { path: '/', element: <p>Inicio</p> },
  { path: '/placement', element: <PlacementPage /> },
  { path: '/placement/:attemptId', element: <PlacementAttemptPage /> },
];

type User = ReturnType<typeof userEvent.setup>;
type Options = Parameters<typeof createPlacementApi>[0];

function setup(options: Options = {}, route = '/placement', me = options.me ?? registeredMe) {
  const api = createPlacementApi(options);
  server.use(...api.handlers);
  const user = userEvent.setup();
  const view = renderWithProviders(null, { route, routes, me });
  return { api, user, ...view };
}

/** Responde con la primera opción (o "No lo sé") la pregunta `number` de la etapa. */
async function answer(user: User, number: number, stage: number, dontKnow = false) {
  await screen.findByText(`Pregunta ${number} de 12 · Etapa ${stage} de 2`);
  if (dontKnow) {
    await user.click(screen.getByRole('button', { name: 'No lo sé' }));
  } else {
    await user.click(screen.getAllByRole('radio')[0]);
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
  }
}

async function answerRange(user: User, from: number, to: number, stage: number) {
  for (let number = from; number <= to; number += 1) await answer(user, number, stage);
}

let speech: SpeechSynthesisMock;
beforeEach(() => {
  speech = installSpeechSynthesisMock();
});
afterEach(() => uninstallSpeechSynthesisMock());

describe('examen de nivel', () => {
  it('examen completo: intro, dos etapas sin feedback, resultado y subir de nivel', async () => {
    const { api, user } = setup();

    expect(
      await screen.findByRole('heading', { name: 'Examen de nivel de inglés' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/No hay tiempo límite/)).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /presentarme/ }));
    await user.click(screen.getByRole('button', { name: 'Empezar el examen' }));

    // Pregunta 1: el foco va al enunciado (en inglés), dentro de un grupo de radio.
    await screen.findByText('Pregunta 1 de 12 · Etapa 1 de 2');
    const legend = screen.getByText('She ___ to work every day. (s1-1)');
    expect(legend.tagName).toBe('LEGEND');
    expect(legend).toHaveAttribute('lang', 'en');
    await waitFor(() => expect(legend).toHaveFocus());
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
    expect(api.starts).toEqual([{ listening: true, selfAssessment: ['a1-1'] }]);

    await answer(user, 1, 1);
    // Lectura: el texto se muestra.
    await screen.findByText('Pregunta 2 de 12 · Etapa 1 de 2');
    expect(screen.getByText(/I am going to Medellín/)).toBeInTheDocument();
    expect(screen.queryByText(/correct|incorrect|acertaste/i)).not.toBeInTheDocument();
    await answer(user, 2, 1);

    // Escucha: el audio se oye como mucho 2 veces y su texto nunca aparece.
    await screen.findByText('Pregunta 3 de 12 · Etapa 1 de 2');
    expect(screen.queryByText(LISTENING_AUDIO)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Escuchar' }));
    expect(speech.utterances.at(-1)?.text).toBe(LISTENING_AUDIO);
    speech.finish();
    await user.click(await screen.findByRole('button', { name: 'Escuchar otra vez' }));
    speech.finish();
    expect(await screen.findByText('Ya no quedan reproducciones.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Escuchar otra vez' })).toBeDisabled();
    expect(speech.utterances).toHaveLength(2);
    await answer(user, 3, 1);

    await answerRange(user, 4, 12, 1);
    expect(
      await screen.findByRole('heading', { name: '¡Vas bien! Unas preguntas más para afinar' }),
    ).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    await answerRange(user, 1, 12, 2);

    expect(
      await screen.findByRole('heading', { name: 'Tu nivel de inglés estimado: B1' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Puedo desenvolverme en un viaje/)).toBeInTheDocument();
    expect(screen.getByText('Gramática')).toBeInTheDocument();
    expect(screen.getByText('6 de 9 (67 %)')).toBeInTheDocument();
    expect(api.answers).toHaveLength(24);
    expect(api.finishes).toBe(1);

    await user.click(screen.getByRole('button', { name: 'Cambiar mi nivel a B1' }));
    expect(await screen.findByText('Listo: tu nivel de inglés es B1.')).toBeInTheDocument();
    expect(api.applies).toEqual([{ accept: true }]);
  }, 30_000);

  it('"No lo sé" envía optionId null', async () => {
    const { api, user } = setup({ openAnswered: 0 }, `/placement/${PLACEMENT_ATTEMPT_ID}`);
    await answer(user, 1, 1, true);
    await screen.findByText('Pregunta 2 de 12 · Etapa 1 de 2');
    expect(api.answers).toEqual([{ itemId: 's1-1', optionId: null }]);
  });

  it('sin voz en inglés empieza sin comprensión auditiva', async () => {
    uninstallSpeechSynthesisMock();
    const { api, user } = setup();

    expect(
      await screen.findByText(/no tiene voz en inglés: el examen no incluirá/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Empezar el examen' }));
    await answerRange(user, 1, 2, 1);
    await screen.findByText('Pregunta 3 de 12 · Etapa 1 de 2');
    expect(screen.getByText('What time does the class start?')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Escuchar' })).not.toBeInTheDocument();
    expect(api.starts).toEqual([{ listening: false }]);
  });

  it('"No puedo escuchar" también empieza sin comprensión auditiva', async () => {
    const { api, user } = setup();
    await user.click(await screen.findByRole('checkbox', { name: /No puedo escuchar/ }));
    await user.click(screen.getByRole('button', { name: 'Empezar el examen' }));
    await screen.findByText('Pregunta 1 de 12 · Etapa 1 de 2');
    expect(api.starts).toEqual([{ listening: false }]);
  });

  it('retoma un intento abierto donde se dejó', async () => {
    const { api, user } = setup({ openAnswered: 5 });

    await user.click(await screen.findByRole('link', { name: 'Continuar el examen' }));
    expect(await screen.findByText('Pregunta 6 de 12 · Etapa 1 de 2')).toBeInTheDocument();
    expect(api.fetched).toEqual([PLACEMENT_ATTEMPT_ID]);
    expect(screen.queryByRole('button', { name: 'Empezar el examen' })).not.toBeInTheDocument();
  });

  it('al salir y volver a un examen a medias sigue en la pregunta siguiente (no repite)', async () => {
    const { api, user, router } = setup();
    await user.click(await screen.findByRole('button', { name: 'Empezar el examen' }));
    await answerRange(user, 1, 3, 1);
    await screen.findByText('Pregunta 4 de 12 · Etapa 1 de 2');

    await act(() => router.navigate('/'));
    expect(await screen.findByText('Inicio')).toBeInTheDocument();
    // Antes de 5 minutos: el intento sigue en caché, pero con 0 respuestas.
    await act(() => router.navigate(`/placement/${PLACEMENT_ATTEMPT_ID}`));

    expect(await screen.findByText('Pregunta 4 de 12 · Etapa 1 de 2')).toBeInTheDocument();
    expect(screen.queryByText('Pregunta 1 de 12 · Etapa 1 de 2')).not.toBeInTheDocument();
    await answer(user, 4, 1);
    await screen.findByText('Pregunta 5 de 12 · Etapa 1 de 2');
    expect(api.answers.map((sent) => sent.itemId)).toEqual(['s1-1', 's1-2', 's1-3', 's1-4']);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('un intento que no existe ofrece volver', async () => {
    setup({}, '/placement/dddddddd-dddd-4ddd-8ddd-dddddddddddd');
    expect(await screen.findByText('No encontramos este examen.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al examen de nivel' })).toHaveAttribute(
      'href',
      '/placement',
    );
  });

  it('un id que no es uuid (400 VALIDATION_ERROR) también es "no encontrado", sin Reintentar', async () => {
    const { api } = setup({}, '/placement/otro');
    expect(await screen.findByText('No encontramos este examen.')).toBeInTheDocument();
    expect(api.fetched).toEqual(['otro']);
    expect(screen.getByRole('link', { name: 'Volver al examen de nivel' })).toHaveAttribute(
      'href',
      '/placement',
    );
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
  });

  it('con cooldown dice cuándo podrá repetirlo y no deja empezar', async () => {
    setup({ canStartAt: '2026-12-23T15:00:00.000Z', lastResult: null });
    expect(await screen.findByText(/^Podrás repetirlo el .+ 23 de diciembre/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Empezar el examen' })).not.toBeInTheDocument();
  });

  it('bajar de nivel avisa de la pausa y por defecto se mantiene', async () => {
    const me = { ...registeredMe, cefrLevel: 'B1' as const };
    const { api, user } = setup(
      { openStage2Answered: 11, suggestion: 'lower', resultLevel: 'A2', me },
      `/placement/${PLACEMENT_ATTEMPT_ID}`,
    );
    await answer(user, 12, 2);

    expect(
      await screen.findByText('Tu resultado es A2. ¿Quieres bajar a A2 para afianzar la base?'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/^Las palabras que empezaste de B2 en adelante quedarán en pausa/),
    ).toBeInTheDocument();
    expect(screen.getByText(/No se pierden: vuelven al subir de nivel/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cambiar mi nivel a A2' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mantener mi nivel' }));
    expect(await screen.findByText('Mantienes tu nivel de inglés (B1).')).toBeInTheDocument();
    expect(api.applies).toEqual([{ accept: false }]);
  });

  it('con el mismo nivel se confirma (también llama a apply)', async () => {
    const me = { ...registeredMe, cefrLevel: 'B2' as const };
    const { api, user } = setup(
      { openStage2Answered: 11, suggestion: 'same', resultLevel: 'B2', capped: true, me },
      `/placement/${PLACEMENT_ATTEMPT_ID}`,
    );
    await answer(user, 12, 2);

    expect(
      await screen.findByRole('heading', { name: 'Tu nivel de inglés estimado: B2 o superior' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Tu nivel de inglés actual (B2) es el adecuado.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Listo: tu nivel de inglés es B2.')).toBeInTheDocument();
    expect(api.applies).toEqual([{ accept: true }]);
  });

  it('en la bienvenida (sin nivel elegido) se empieza con un solo botón', async () => {
    const me = { ...registeredMe, levelChosen: false };
    const { api, user } = setup(
      { openStage2Answered: 11, suggestion: 'raise', resultLevel: 'A2', me },
      `/placement/${PLACEMENT_ATTEMPT_ID}`,
    );
    await answer(user, 12, 2);

    await user.click(await screen.findByRole('button', { name: 'Empezar en A2' }));
    expect(await screen.findByText('Listo: tu nivel de inglés es A2.')).toBeInTheDocument();
    expect(api.applies).toEqual([{ accept: true }]);
  });

  it('la intro muestra el último resultado con su etiqueta y enlaza a él', async () => {
    setup({
      canStartAt: '2026-12-23T15:00:00.000Z',
      lastResult: {
        attemptId: PLACEMENT_ATTEMPT_ID,
        finishedAt: '2026-12-16T10:12:00.000Z',
        applied: null,
        result: placementResult({ level: 'B2', capped: true }),
      },
    });
    expect(
      await screen.findByText(
        'Tu último resultado: nivel de inglés B2 o superior (aún no decidiste si aplicarlo).',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver y decidir' })).toHaveAttribute(
      'href',
      `/placement/${PLACEMENT_ATTEMPT_ID}`,
    );
  });

  it('un examen terminado muestra su resultado y lo que ya se decidió', async () => {
    const me = { ...registeredMe, cefrLevel: 'A2' as const };
    setup({ finished: { applied: 'declined' }, me }, `/placement/${PLACEMENT_ATTEMPT_ID}`);
    expect(
      await screen.findByRole('heading', { name: 'Tu nivel de inglés estimado: B1' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Ya decidiste mantener tu nivel de inglés (A2).')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Cambiar mi nivel/ })).not.toBeInTheDocument();
  });

  it('un examen terminado sin decidir deja aplicarlo', async () => {
    const { api, user } = setup(
      { finished: { applied: null } },
      `/placement/${PLACEMENT_ATTEMPT_ID}`,
    );
    await user.click(await screen.findByRole('button', { name: 'Cambiar mi nivel a B1' }));
    expect(await screen.findByText('Listo: tu nivel de inglés es B1.')).toBeInTheDocument();
    expect(api.applies).toEqual([{ accept: true }]);
    expect(api.finishes).toBe(0);
  });

  it('sin escucha el resultado lo dice', async () => {
    uninstallSpeechSynthesisMock();
    const { user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Empezar el examen' }));
    await answerRange(user, 1, 12, 1);
    await user.click(await screen.findByRole('button', { name: 'Continuar' }));
    await answerRange(user, 1, 12, 2);
    expect(
      await screen.findByText('Este resultado no incluye comprensión auditiva.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Comprensión auditiva')).not.toBeInTheDocument();
  }, 30_000);

  it('503 PLACEMENT_UNAVAILABLE al empezar lo dice con un texto claro', async () => {
    const { user } = setup({ unavailable: 'start' });
    await user.click(await screen.findByRole('button', { name: 'Empezar el examen' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El examen no está disponible ahora. Inténtalo más tarde.',
    );
  });

  it('503 PLACEMENT_UNAVAILABLE al responder lo dice y deja la pregunta', async () => {
    const { user } = setup(
      { openAnswered: 0, unavailable: 'answer' },
      `/placement/${PLACEMENT_ATTEMPT_ID}`,
    );
    await answer(user, 1, 1, true);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El examen no está disponible ahora. Inténtalo más tarde.',
    );
    expect(screen.getByText('Pregunta 1 de 12 · Etapa 1 de 2')).toBeInTheDocument();
  });

  it('si el intento caducó al responder, avisa que caducó', async () => {
    const { user } = setup(
      { openAnswered: 3, expiresOn: 'answer' },
      `/placement/${PLACEMENT_ATTEMPT_ID}`,
    );
    await answer(user, 4, 1);
    expect(
      await screen.findByText('Este examen caducó: pasaron más de 24 horas sin terminarlo.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al examen de nivel' })).toBeInTheDocument();
  });

  it('si el intento caducó al pedir el resultado (404 en finish), avisa que caducó', async () => {
    const { api, user } = setup(
      { openStage2Answered: 11, expiresOn: 'finish' },
      `/placement/${PLACEMENT_ATTEMPT_ID}`,
    );
    await answer(user, 12, 2);
    expect(
      await screen.findByText('Este examen caducó: pasaron más de 24 horas sin terminarlo.'),
    ).toBeInTheDocument();
    expect(api.finishes).toBe(1);
    expect(screen.queryByText('Calculando tu nivel de inglés…')).not.toBeInTheDocument();
  });

  it('si finish falla y tampoco se puede releer el intento, ofrece reintentar', async () => {
    const { api, user } = setup(
      // El GET 1 es el de la página; el 2, el de ponerse al día tras el fallo de finish.
      { openStage2Answered: 11, finishFailures: 1, fetchFailsFrom: 2 },
      `/placement/${PLACEMENT_ATTEMPT_ID}`,
    );
    await answer(user, 12, 2);

    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Error PLACEMENT_INCOMPLETE.');
    expect(screen.queryByText('Calculando tu nivel de inglés…')).not.toBeInTheDocument();
    expect(api.finishes).toBe(1);

    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(
      await screen.findByRole('heading', { name: 'Tu nivel de inglés estimado: B1' }),
    ).toBeInTheDocument();
    expect(api.finishes).toBe(2);
  });

  it('si finish sigue fallando tras ponerse al día, no lo pide sin fin: ofrece reintentar', async () => {
    const { api, user } = setup(
      { openStage2Answered: 11, finishFailures: 2 },
      `/placement/${PLACEMENT_ATTEMPT_ID}`,
    );
    await answer(user, 12, 2);

    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(api.finishes).toBe(2);
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(
      await screen.findByRole('heading', { name: 'Tu nivel de inglés estimado: B1' }),
    ).toBeInTheDocument();
    expect(api.finishes).toBe(3);
  });

  it('si responder da 409 y tampoco se puede releer el intento, lo dice', async () => {
    const { user } = setup(
      { openAnswered: 3, fetchFailsFrom: 2 },
      `/placement/${PLACEMENT_ATTEMPT_ID}`,
    );
    await screen.findByText('Pregunta 4 de 12 · Etapa 1 de 2');
    // Otra pestaña respondió la 4 mientras tanto.
    server.use(
      http.post(apiUrl('/placement/attempts/:id/answers'), () =>
        HttpResponse.json(
          { statusCode: 409, code: 'PLACEMENT_ALREADY_ANSWERED', message: 'Ya respondida.' },
          { status: 409 },
        ),
      ),
    );
    await answer(user, 4, 1);
    expect(await screen.findByRole('alert')).toHaveTextContent('Ya respondida.');
    expect(screen.getByRole('button', { name: 'No lo sé' })).toBeEnabled();
  });

  it('una reproducción que falla no gasta una escucha', async () => {
    const { user } = setup({ openAnswered: 2 }, `/placement/${PLACEMENT_ATTEMPT_ID}`);
    await user.click(await screen.findByRole('button', { name: 'Escuchar' }));
    expect(screen.getByRole('button', { name: 'Reproduciendo…' })).toBeDisabled();
    speech.fail();

    expect(await screen.findByText(/No se pudo reproducir el audio/)).toBeInTheDocument();
    expect(screen.getByText(/Puedes escucharlo 2 veces\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Escuchar' })).toBeEnabled();
  });

  it('un resultado ya aplicado lo dice sin romperse', async () => {
    const { user } = setup(
      { openStage2Answered: 11, alreadyApplied: true },
      `/placement/${PLACEMENT_ATTEMPT_ID}`,
    );
    await answer(user, 12, 2);
    await user.click(await screen.findByRole('button', { name: 'Cambiar mi nivel a B1' }));
    expect(await screen.findByText('Este resultado ya se había aplicado.')).toBeInTheDocument();
  });
});
