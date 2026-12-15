import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AchievementDto } from '@/features/achievements/api';
import { createPronunciationApi, PRONUNCIATION_SESSION_ID } from '@/test/fixtures/pronunciation';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import type { PronunciationItemDto, PronunciationSummaryDto } from './api';
import { PronunciationSummary } from './PronunciationSummary';

const item = (overrides: Partial<PronunciationItemDto>): PronunciationItemDto => ({
  itemId: 'pi-1',
  kind: 'word',
  textEn: 'schedule',
  textEs: 'horario',
  attemptsLeft: 2,
  bestScore: 1,
  bestQuality: 'excellent',
  bestWords: null,
  skipped: false,
  ...overrides,
});

const items: PronunciationItemDto[] = [
  item({ itemId: 'pi-1', textEn: 'schedule', bestQuality: 'excellent' }),
  item({ itemId: 'pi-2', textEn: 'meeting', bestQuality: 'good', bestScore: 0.7 }),
  item({ itemId: 'pi-3', textEn: 'weather', bestQuality: 'retry', bestScore: 0.2 }),
  item({
    itemId: 'pi-4',
    kind: 'phrase',
    textEn: 'Nice to meet you, Anna.',
    attemptsLeft: 0,
    bestScore: null,
    bestQuality: null,
    skipped: true,
  }),
];

const summary = (overrides: Partial<PronunciationSummaryDto> = {}): PronunciationSummaryDto => ({
  excellent: 1,
  good: 1,
  retry: 1,
  skipped: 1,
  pointsEarned: 7,
  pointsAwarded: 7,
  capReached: false,
  dailyPointsCap: 100,
  ...overrides,
});

const achievement: AchievementDto = {
  code: 'pronunciation-first',
  name: 'Primera palabra',
  description: 'Pronuncia bien (good o excellent) tu primera palabra o frase.',
  icon: '🗣️',
};

const renderSummary = (
  props: Partial<Parameters<typeof PronunciationSummary>[0]> = {},
  { withApi = false } = {},
) => {
  const api = createPronunciationApi();
  if (withApi) server.use(...api.handlers);
  const result = renderWithProviders(null, {
    route: '/summary',
    routes: [
      {
        path: '/summary',
        element: <PronunciationSummary items={items} summary={summary()} {...props} />,
      },
      { path: '/pronunciation/:sessionId', element: <p>Nueva sesión</p> },
      { path: '/', element: <p>Panel</p> },
    ],
  });
  return { ...result, api };
};

const row = (text: string) => screen.getByText(text).closest('li') as HTMLElement;

describe('PronunciationSummary', () => {
  it('muestra cada ítem con su mejor calidad y sus puntos, y el total', () => {
    renderSummary();

    expect(screen.getByRole('heading', { level: 1, name: '¡Sesión terminada!' })).toHaveFocus();
    expect(screen.getByText('1 de 4 con pronunciación excelente')).toBeInTheDocument();

    expect(row('schedule')).toHaveTextContent('🟢');
    expect(row('schedule')).toHaveTextContent('Palabra · Excelente');
    expect(row('schedule')).toHaveTextContent('+5 puntos');
    expect(row('meeting')).toHaveTextContent('🟡');
    expect(row('meeting')).toHaveTextContent('Bien');
    expect(row('meeting')).toHaveTextContent('+2 puntos');
    expect(row('weather')).toHaveTextContent('🔴');
    expect(row('weather')).toHaveTextContent('A repetir');
    expect(row('weather')).toHaveTextContent('+0 puntos');
    expect(row('Nice to meet you, Anna.')).toHaveTextContent('⏭️');
    expect(row('Nice to meet you, Anna.')).toHaveTextContent('Frase · Saltado');
    expect(row('Nice to meet you, Anna.')).toHaveTextContent('+0 puntos');
    expect(within(row('schedule')).getByText('schedule')).toHaveAttribute('lang', 'en');

    const total = screen.getByText('Puntos ganados').parentElement as HTMLElement;
    expect(total).toHaveTextContent('7');
    expect(total).toHaveTextContent('Sumados en cada intento.');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    expect(screen.queryByText(/Logro desbloqueado/)).not.toBeInTheDocument();
  });

  it('con el tope diario alcanzado lo avisa y muestra lo sumado frente a lo conseguido', () => {
    renderSummary({
      summary: summary({ pointsAwarded: 2, capReached: true }),
    });

    expect(screen.getByRole('note')).toHaveTextContent(
      'Llegaste al tope diario de puntos de pronunciación (100). Puedes seguir practicando.',
    );
    const total = screen.getByText('Puntos ganados').parentElement as HTMLElement;
    expect(total).toHaveTextContent('2');
    expect(total).toHaveTextContent('de 7 conseguidos en la sesión');
  });

  it('muestra los logros ganados', () => {
    renderSummary({ newAchievements: [achievement] });

    expect(screen.getByRole('heading', { name: /Logro desbloqueado/ })).toBeInTheDocument();
    expect(screen.getByText('Primera palabra')).toBeInTheDocument();
  });

  it('"Volver al panel" lleva al inicio', async () => {
    const user = userEvent.setup();
    const { router } = renderSummary();

    await user.click(screen.getByRole('link', { name: 'Volver al panel' }));

    expect(router.state.location.pathname).toBe('/');
  });

  it('"Otra práctica" crea una sesión nueva y va a ella', async () => {
    const user = userEvent.setup();
    const { router } = renderSummary({}, { withApi: true });

    await user.click(screen.getByRole('button', { name: 'Otra práctica' }));

    expect(await screen.findByText('Nueva sesión')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/pronunciation/${PRONUNCIATION_SESSION_ID}`);
  });
});
