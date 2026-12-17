import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AchievementDto } from '@/features/achievements/api';
import { fixtureEndings, storyAchievement } from '@/test/fixtures/stories';
import { renderWithProviders } from '@/test/render';
import type { StoryDetailDto, StoryEndingDto, StoryRunSummaryDto } from './api';
import { StoryEnding } from './StoryEnding';

const story = (endings: StoryEndingDto[], endingsTotal = 3): StoryDetailDto => ({
  slug: 'the-lost-laptop',
  order: 3,
  title: 'El portátil perdido',
  cefrLevel: 'A2',
  levelState: 'available',
  summaryEs: 'Pierdes el portátil.',
  cover: '💻',
  recommended: true,
  endingsFound: endings.length,
  endingsTotal,
  endings,
  activeRunId: null,
});

const summaryFor = (
  ending: StoryEndingDto,
  overrides: Partial<StoryRunSummaryDto> = {},
): StoryRunSummaryDto => ({
  endingId: ending.id,
  endingTitleEs: ending.titleEs,
  endingType: ending.type,
  newEnding: true,
  points: 10,
  bonus: 10,
  correctAnswers: 2,
  questions: 3,
  endingsFound: 1,
  endingsTotal: 3,
  ...overrides,
});

type Options = {
  ending?: StoryEndingDto;
  summary?: StoryRunSummaryDto | null;
  newAchievements?: AchievementDto[];
  detail?: StoryDetailDto;
  rereading?: boolean;
};

function renderEnding({
  ending = fixtureEndings.happy,
  summary = summaryFor(ending),
  newAchievements = [],
  detail = story([ending]),
  rereading = false,
}: Options = {}) {
  const onReread = jest.fn();
  const view = renderWithProviders(
    <StoryEnding
      ending={ending}
      result={{ summary, newAchievements }}
      story={detail}
      rereading={rereading}
      onReread={onReread}
    />,
    { route: '/stories/the-lost-laptop' },
  );
  return { ...view, onReread };
}

const endingsList = () =>
  within(screen.getByRole('region', { name: /finales descubiertos/i })).getAllByRole('listitem');

describe('StoryEnding', () => {
  it('muestra un final bueno con su título y tipo, y el título recibe el foco', () => {
    renderEnding();

    const heading = screen.getByRole('heading', { level: 2, name: 'Final feliz' });
    expect(heading).toHaveFocus();
    expect(screen.getAllByText('Final bueno').length).toBeGreaterThan(0);
    expect(screen.queryByText(/prueba otras decisiones/i)).not.toBeInTheDocument();
  });

  it('muestra un final neutral', () => {
    const ending = fixtureEndings['plan-b'];
    renderEnding({ ending });

    expect(screen.getByRole('heading', { level: 2, name: 'El plan B' })).toBeInTheDocument();
    expect(screen.getAllByText('Final neutral').length).toBeGreaterThan(0);
    expect(screen.queryByText(/prueba otras decisiones/i)).not.toBeInTheDocument();
  });

  it('anima a probar otras decisiones en un final malo', () => {
    const ending = fixtureEndings.late;
    renderEnding({ ending });

    expect(screen.getByRole('heading', { level: 2, name: 'Demasiado tarde' })).toBeInTheDocument();
    expect(screen.getAllByText('Final malo').length).toBeGreaterThan(0);
    expect(
      screen.getByText(/prueba otras decisiones para descubrir otros finales/i),
    ).toBeInTheDocument();
  });

  it('un final nuevo muestra el aviso, el bono y los puntos con el bono', () => {
    renderEnding();

    expect(screen.getByText('¡Final nuevo!')).toBeInTheDocument();
    expect(screen.getByText('+10 puntos de bono por descubrirlo')).toBeInTheDocument();
    expect(screen.queryByText(/ya conocías este final/i)).not.toBeInTheDocument();

    const points = screen.getByText('Puntos ganados').closest('div') as HTMLElement;
    expect(within(points).getByText('20')).toBeInTheDocument();
    expect(within(points).getByText(/10 puntos ganados en las preguntas/)).toBeInTheDocument();
    expect(within(points).getByText('+10 por final nuevo')).toBeInTheDocument();

    const correct = screen.getByText('Preguntas acertadas').closest('div') as HTMLElement;
    expect(within(correct).getByText('2 de 3')).toBeInTheDocument();
  });

  it('un final repetido no da bono', () => {
    const ending = fixtureEndings.happy;
    renderEnding({
      summary: summaryFor(ending, { newEnding: false, bonus: 0, points: 15, correctAnswers: 3 }),
    });

    expect(screen.queryByText('¡Final nuevo!')).not.toBeInTheDocument();
    expect(screen.queryByText(/de bono/)).not.toBeInTheDocument();
    expect(screen.queryByText(/por final nuevo/)).not.toBeInTheDocument();
    expect(screen.getByText('Ya conocías este final.')).toBeInTheDocument();

    const points = screen.getByText('Puntos ganados').closest('div') as HTMLElement;
    expect(within(points).getByText('15')).toBeInTheDocument();
  });

  it('cuenta los finales descubiertos y pone "???" en los que faltan', () => {
    const ending = fixtureEndings.late;
    renderEnding({
      ending,
      summary: summaryFor(ending, { endingsFound: 2 }),
      detail: story([fixtureEndings.happy, ending]),
    });

    expect(
      screen.getByRole('heading', { level: 3, name: /finales descubiertos 2\/3/i }),
    ).toBeInTheDocument();
    const items = endingsList();
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('Final feliz');
    expect(items[1]).toHaveTextContent('Demasiado tarde');
    expect(items[1]).toHaveTextContent('Este final');
    expect(items[2]).toHaveTextContent('???');
  });

  it('agrega el final actual si el detalle aún no lo trae', () => {
    renderEnding({ detail: story([]) });

    expect(screen.getByRole('heading', { name: /finales descubiertos 1\/3/i })).toBeInTheDocument();
    const items = endingsList();
    expect(items[0]).toHaveTextContent('Final feliz');
    expect(items.filter((item) => item.textContent?.includes('???'))).toHaveLength(2);
  });

  it('con todos los finales descubiertos no quedan "???"', () => {
    const all = Object.values(fixtureEndings);
    renderEnding({
      detail: story(all),
      summary: summaryFor(fixtureEndings.happy, { endingsFound: 3 }),
    });

    expect(screen.getByRole('heading', { name: /finales descubiertos 3\/3/i })).toBeInTheDocument();
    expect(screen.queryByText('???')).not.toBeInTheDocument();
  });

  it('muestra los logros ganados', () => {
    renderEnding({
      newAchievements: [storyAchievement('story-first'), storyAchievement('story-all-endings')],
    });

    const achievements = screen.getByRole('region', { name: /¡logros desbloqueados!/i });
    expect(within(achievements).getByText('Lector')).toBeInTheDocument();
    expect(within(achievements).getByText('Explorador')).toBeInTheDocument();
  });

  it('sin logros no muestra la sección', () => {
    renderEnding();

    expect(screen.queryByText(/logros? desbloqueados?/i)).not.toBeInTheDocument();
  });

  it('al retomar una lectura terminada (sin resumen) muestra el final y los descubiertos', () => {
    renderEnding({ summary: null });

    expect(screen.getByRole('heading', { level: 2, name: 'Final feliz' })).toBeInTheDocument();
    expect(screen.queryByText('Puntos ganados')).not.toBeInTheDocument();
    expect(screen.queryByText('¡Final nuevo!')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /finales descubiertos 1\/3/i })).toBeInTheDocument();
  });

  it('"Leer otra vez" llama al callback y "Más historias" lleva a /stories', async () => {
    const user = userEvent.setup();
    const { onReread } = renderEnding();

    await user.click(
      screen.getByRole('button', { name: 'Leer otra vez para descubrir otro final' }),
    );
    expect(onReread).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Más historias' })).toHaveAttribute('href', '/stories');
  });

  it('mientras prepara la nueva lectura el botón queda desactivado', () => {
    renderEnding({ rereading: true });

    expect(screen.getByRole('button', { name: 'Preparando…' })).toBeDisabled();
  });
});
