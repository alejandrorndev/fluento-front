import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type {
  ListeningAnswerResultDto,
  ListeningItemDto,
  ListeningSummaryDto,
} from '@/features/listening/api';
import { createListeningApi, listeningAchievement } from '@/test/fixtures/listening';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import {
  installSpeechSynthesisMock,
  uninstallSpeechSynthesisMock,
  type SpeechSynthesisMock,
} from '@/test/speech-mocks';
import { ListeningSummary } from './ListeningSummary';

const perfectSummary: ListeningSummaryDto = {
  correct: 10,
  total: 10,
  chooseCorrect: 6,
  chooseTotal: 6,
  dictationCorrect: 4,
  dictationTotal: 4,
  almostCount: 0,
  skipped: 0,
  wrong: 0,
  points: 62,
  perfectBonus: 10,
  pointsAwarded: 72,
  perfect: true,
};

function answer(
  item: Pick<ListeningItemDto, 'itemId' | 'type' | 'audioText'>,
  correct: boolean,
): ListeningAnswerResultDto {
  const choose = item.type === 'choose';
  return {
    itemId: item.itemId,
    correct,
    almost: false,
    skipped: false,
    expected: item.audioText,
    pointsAwarded: correct ? (choose ? 5 : 8) : 0,
    correctOptionId: choose ? 'right' : null,
    term: item.audioText,
    meaningEs: '—',
    optionId: choose ? (correct ? 'right' : 'wrong') : null,
    text: choose ? null : correct ? item.audioText : 'something else',
  };
}

const choose = (itemId: string, audioText: string, correct: boolean | null): ListeningItemDto => {
  const item = { itemId, type: 'choose' as const, audioText };
  return { ...item, options: [], answer: correct === null ? null : answer(item, correct) };
};

const dictation = (itemId: string, audioText: string, correct: boolean): ListeningItemDto => {
  const item = { itemId, type: 'dictation' as const, audioText };
  return { ...item, options: [], answer: answer(item, correct) };
};

/** 3 `choose` (uno fallado y uno sin responder) y 2 dictados (uno fallado). */
const mixedItems: ListeningItemDto[] = [
  choose('i1', 'apple', true),
  dictation('i2', 'thank you very much', false),
  choose('i3', 'deadline', false),
  dictation('i4', 'hello', true),
  choose('i5', 'meeting', null),
];

const mixedSummary: ListeningSummaryDto = {
  correct: 2,
  total: 5,
  chooseCorrect: 1,
  chooseTotal: 3,
  dictationCorrect: 1,
  dictationTotal: 2,
  almostCount: 0,
  skipped: 0,
  wrong: 3,
  points: 13,
  perfectBonus: 0,
  pointsAwarded: 13,
  perfect: false,
};

const renderSummary = (props: Parameters<typeof ListeningSummary>[0]) =>
  renderWithProviders(null, {
    route: '/listening/done',
    routes: [
      { path: '/listening/done', element: <ListeningSummary {...props} /> },
      { path: '/listening/:sessionId', element: <p>Sesión nueva</p> },
      { path: '/', element: <p>Panel</p> },
    ],
  });

let tts: SpeechSynthesisMock;
beforeEach(() => {
  tts = installSpeechSynthesisMock();
});
afterEach(() => uninstallSpeechSynthesisMock());

describe('ListeningSummary', () => {
  it('sesión perfecta: 10/10, desglose, puntos con el bono y logros', async () => {
    renderSummary({
      summary: perfectSummary,
      newAchievements: [listeningAchievement('listening-perfect')],
    });

    const heading = screen.getByRole('heading', { level: 1, name: '¡Oído perfecto!' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByText('¡Sesión perfecta!')).toBeInTheDocument();
    const breakdown = screen.getByRole('list', { name: 'Aciertos por tipo' });
    expect(breakdown).toHaveTextContent('Elegir lo que oíste: 6/6');
    expect(breakdown).toHaveTextContent('Dictados: 4/4');
    expect(screen.getByText('Aciertos').nextElementSibling).toHaveTextContent('10/10');
    expect(screen.getByText('Puntos ganados').nextElementSibling).toHaveTextContent('72');
    // Los de los ítems ya se sumaron al responder; el bono va aparte.
    expect(screen.getByText('62 puntos ganados en los ítems')).toBeInTheDocument();
    expect(screen.getByText('+10 por sesión perfecta')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /¡Logro desbloqueado!/ })).toHaveTextContent(
      'Oído fino',
    );
    expect(screen.queryByRole('region', { name: 'Para escuchar otra vez' })).toBeNull();
  });

  it('con errores: sin bono, título según los aciertos y lista de lo que se escapó con 🔊', async () => {
    const user = userEvent.setup();
    renderSummary({ summary: mixedSummary, items: mixedItems });

    expect(screen.getByRole('heading', { level: 1, name: '¡Sesión terminada!' })).toBeVisible();
    expect(screen.queryByText(/sesión perfecta/i)).toBeNull();
    expect(screen.getByText('Puntos ganados').nextElementSibling).toHaveTextContent('13');
    expect(screen.getByText('13 puntos ganados en los ítems')).toBeInTheDocument();
    const breakdown = screen.getByRole('list', { name: 'Aciertos por tipo' });
    expect(breakdown).toHaveTextContent('Elegir lo que oíste: 1/3');
    expect(breakdown).toHaveTextContent('Dictados: 1/2');
    expect(screen.queryByRole('region', { name: /Logro/ })).toBeNull();

    const missed = within(screen.getByRole('region', { name: 'Para escuchar otra vez' }));
    const rows = missed.getAllByRole('listitem');
    expect(rows.map((row) => row.querySelector('[lang="en"]')?.textContent)).toEqual([
      'thank you very much',
      'deadline',
      'meeting',
    ]);
    expect(rows[0]).toHaveTextContent('Dictado');
    expect(rows[1]).toHaveTextContent('Elegir');

    await user.click(missed.getByRole('button', { name: 'Escuchar: deadline' }));
    expect(tts.utterances.at(-1)?.text).toBe('deadline');
  });

  it('70 % o más es "¡Muy buen oído!"; sin los ítems no hay lista de lo que se escapó', () => {
    renderSummary({
      summary: {
        ...mixedSummary,
        correct: 7,
        total: 10,
        chooseCorrect: 4,
        chooseTotal: 6,
        dictationCorrect: 3,
        dictationTotal: 4,
      },
    });

    expect(screen.getByRole('heading', { level: 1, name: '¡Muy buen oído!' })).toBeVisible();
    const breakdown = screen.getByRole('list', { name: 'Aciertos por tipo' });
    expect(breakdown).toHaveTextContent('Elegir lo que oíste: 4/6');
    expect(breakdown).toHaveTextContent('Dictados: 3/4');
    expect(screen.queryByRole('region', { name: 'Para escuchar otra vez' })).toBeNull();
  });

  it('"No lo entendí" no cuenta como fallo: aviso neutro y en la lista con 🐢 y sin rojo', async () => {
    const user = userEvent.setup();
    const skippedItem: ListeningItemDto = {
      ...dictation('i6', 'see you soon', false),
    };
    skippedItem.answer = { ...skippedItem.answer!, text: '', skipped: true };
    renderSummary({
      summary: {
        correct: 2,
        total: 3,
        chooseCorrect: 1,
        chooseTotal: 1,
        dictationCorrect: 1,
        dictationTotal: 2,
        almostCount: 0,
        skipped: 1,
        wrong: 0,
        points: 13,
        perfectBonus: 0,
        pointsAwarded: 13,
        perfect: false,
      },
      items: [choose('i1', 'apple', true), dictation('i4', 'hello', true), skippedItem],
    });

    // 2 de 2 sin contar el saltado: buen resultado, no "sesión terminada".
    expect(screen.getByRole('heading', { level: 1, name: '¡Muy buen oído!' })).toBeVisible();
    expect(screen.getByText('Aciertos').nextElementSibling).toHaveTextContent('2/3');
    expect(
      screen.getByText('1 audio que no entendiste (no cuenta como fallo)', { exact: false }),
    ).toBeInTheDocument();
    const missed = within(screen.getByRole('region', { name: 'Para escuchar otra vez' }));
    const [row] = missed.getAllByRole('listitem');
    expect(row).toHaveTextContent('No lo entendí');
    expect(row).not.toHaveClass('bg-error/10');
    await user.click(missed.getByRole('button', { name: 'Escuchar lento: see you soon' }));
    expect(tts.utterances.at(-1)?.rate).toBe(0.75);
  });

  it('"Otra sesión" crea una sesión y lleva a ella; "Volver al panel" va a /', async () => {
    const api = createListeningApi();
    server.use(...api.handlers);
    const user = userEvent.setup();
    const { router } = renderSummary({ summary: mixedSummary, items: mixedItems });

    expect(screen.getByRole('link', { name: 'Volver al panel' })).toHaveAttribute('href', '/');
    await user.click(screen.getByRole('button', { name: 'Otra sesión' }));

    expect(await screen.findByText('Sesión nueva')).toBeInTheDocument();
    expect(api.created()).toBe(1);
    expect(router.state.location.pathname).toMatch(/^\/listening\/listening-new-/);
  });
});
