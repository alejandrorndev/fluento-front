import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { routes } from '@/app/routes';
import { dashboardResolver, type DashboardOverrides } from '@/test/fixtures/dashboard';
import { createDialoguesApi } from '@/test/fixtures/dialogues';
import { createGrammarApi } from '@/test/fixtures/grammar';
import { createStoriesApi } from '@/test/fixtures/stories';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';

const renderDashboard = (overrides: DashboardOverrides = {}) => {
  server.use(http.get(apiUrl('/dashboard'), dashboardResolver(overrides)));
  return renderWithProviders(null, { route: '/', routes });
};

const strip = () => screen.findByRole('navigation', { name: 'Practicar' });

/** Enlace de la franja cuyo nombre accesible empieza por el título dado. */
const access = async (title: string) =>
  within(await strip()).getByRole('link', { name: new RegExp(`^${title}\\b`) });

describe('franja "Practicar" del panel: Diálogos', () => {
  it('muestra el diálogo recomendado y lleva a él', async () => {
    const user = userEvent.setup();
    server.use(...createDialoguesApi().handlers);
    const { router } = renderDashboard();

    const link = await access('Diálogos');
    expect(link).toHaveAccessibleName('Diálogos Entrevista: preséntate');
    expect(link).toHaveAttribute('href', '/dialogues/job-interview-intro');

    await user.click(link);

    expect(router.state.location.pathname).toBe('/dialogues/job-interview-intro');
  });

  it('un diálogo de reto lleva la marca "Reto"', async () => {
    renderDashboard({
      dialogues: {
        next: { slug: 'debate', title: 'Un debate', cefrLevel: 'B2', isChallenge: true },
        completed: 3,
        total: 12,
      },
    });

    const link = await access('Diálogos');
    expect(link).toHaveAccessibleName('Diálogos Un debate · Reto');
    expect(link).toHaveTextContent('🔥');
    expect(link).toHaveAttribute('href', '/dialogues/debate');
  });

  it('con todos completados lo celebra y enlaza a la lista', async () => {
    renderDashboard({ dialogues: { next: null, completed: 12, total: 12 } });

    const link = await access('Diálogos');
    expect(link).toHaveTextContent('¡Completaste todos los diálogos!');
    expect(link).toHaveAttribute('href', '/dialogues');
  });

  it('sin diálogos invita a conversar y enlaza a la lista', async () => {
    renderDashboard({ dialogues: { next: null, completed: 0, total: 0 } });

    const link = await access('Diálogos');
    expect(link).toHaveTextContent('Conversa en inglés');
    expect(link).not.toHaveTextContent('¡Completaste');
    expect(link).toHaveAttribute('href', '/dialogues');
  });
});

describe('franja "Practicar" del panel: Historias', () => {
  it('muestra la historia recomendada y lleva a ella', async () => {
    const user = userEvent.setup();
    server.use(...createStoriesApi().handlers);
    const { router } = renderDashboard();

    const link = await access('Historias');
    expect(link).toHaveAccessibleName('Historias La excursión a la montaña');
    expect(link).not.toHaveTextContent('Reto');

    await user.click(link);

    expect(router.state.location.pathname).toBe('/stories/the-mountain-trip');
  });

  it('una historia de reto lleva la marca "Reto"', async () => {
    renderDashboard({
      stories: {
        endingsFound: 0,
        endingsTotal: 18,
        next: { slug: 'first-day-at-work', title: 'Primer día de trabajo', isChallenge: true },
      },
    });

    const link = await access('Historias');
    expect(link).toHaveAccessibleName('Historias Primer día de trabajo · Reto');
    expect(link).toHaveAttribute('href', '/stories/first-day-at-work');
  });

  it('con todos los finales descubiertos lo celebra y enlaza a la lista', async () => {
    renderDashboard({ stories: { endingsFound: 18, endingsTotal: 18, next: null } });

    const link = await access('Historias');
    expect(link).toHaveTextContent('¡Descubriste todos los finales!');
    expect(link).toHaveAttribute('href', '/stories');
  });

  it('sin historias no celebra nada', async () => {
    renderDashboard({ stories: { endingsFound: 0, endingsTotal: 0, next: null } });

    const link = await access('Historias');
    expect(link).toHaveTextContent('Pronto habrá historias para leer');
    expect(link).not.toHaveTextContent('¡Descubriste');
    expect(link).toHaveAttribute('href', '/stories');
  });
});

describe('franja "Practicar" del panel: Escuchar', () => {
  it('muestra las sesiones y el mejor resultado, y lleva a Escuchar', async () => {
    const user = userEvent.setup();
    const { router } = renderDashboard({
      listening: { sessionsCompleted: 4, bestScore: 8, activeSessionId: null },
    });

    const link = await access('Escuchar');
    expect(link).toHaveAccessibleName('Escuchar 4 sesiones · Mejor: 8/10');

    await user.click(link);

    expect(router.state.location.pathname).toBe('/listening');
  });

  it('con una sesión usa el singular', async () => {
    renderDashboard({ listening: { sessionsCompleted: 1, bestScore: 10, activeSessionId: null } });

    expect(await access('Escuchar')).toHaveAccessibleName('Escuchar 1 sesión · Mejor: 10/10');
  });

  it('sin sesiones invita a practicar', async () => {
    renderDashboard({
      listening: { sessionsCompleted: 0, bestScore: null, activeSessionId: null },
    });

    const link = await access('Escuchar');
    expect(link).toHaveTextContent('Reconoce palabras sin verlas');
    expect(link).not.toHaveTextContent('Mejor');
    expect(link).toHaveAttribute('href', '/listening');
  });
});

describe('franja "Practicar" del panel: "Ver todo"', () => {
  it('despliega y pliega Pronunciar y Gramática', async () => {
    const user = userEvent.setup();
    renderDashboard();

    const nav = await strip();
    const toggle = within(nav).getByRole('button', { name: 'Ver todo' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(nav).queryByRole('link', { name: /^Pronunciar/ })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /^Gramática/ })).not.toBeInTheDocument();

    await user.click(toggle);

    expect(toggle).toHaveAccessibleName('Ver menos');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(nav).getByRole('link', { name: /^Pronunciar/ })).toHaveAttribute(
      'href',
      '/pronunciation',
    );
    expect(within(nav).getByRole('link', { name: /^Gramática/ })).toHaveAccessibleName(
      'Gramática 1/12 lecciones aprobadas',
    );

    await user.click(toggle);

    expect(toggle).toHaveAccessibleName('Ver todo');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(nav).queryByRole('link', { name: /^Pronunciar/ })).not.toBeInTheDocument();
  });

  it('Gramática lleva a la lista de lecciones', async () => {
    const user = userEvent.setup();
    server.use(...createGrammarApi().handlers);
    const { router } = renderDashboard();

    const nav = await strip();
    await user.click(within(nav).getByRole('button', { name: 'Ver todo' }));
    await user.click(within(nav).getByRole('link', { name: /^Gramática/ }));

    expect(router.state.location.pathname).toBe('/grammar');
  });
});

describe('franja "Practicar" del panel: Pronunciar', () => {
  const openPronunciation = async (user: ReturnType<typeof userEvent.setup>) => {
    const nav = await strip();
    await user.click(within(nav).getByRole('button', { name: 'Ver todo' }));
    return within(nav).getByRole('link', { name: /^Pronunciar/ });
  };

  it('muestra las sesiones y los ítems excelentes, y lleva a practicar', async () => {
    const user = userEvent.setup();
    const { router } = renderDashboard();

    const link = await openPronunciation(user);
    expect(link).toHaveAccessibleName('Pronunciar 3 sesiones · 14 ítems excelentes');

    await user.click(link);

    expect(router.state.location.pathname).toBe('/pronunciation');
  });

  it('usa el singular con una sesión y un ítem excelente', async () => {
    const user = userEvent.setup();
    renderDashboard({
      pronunciation: { sessionsCompleted: 1, excellentTotal: 1, activeSessionId: null },
    });

    expect(await openPronunciation(user)).toHaveAccessibleName(
      'Pronunciar 1 sesión · 1 ítem excelente',
    );
  });

  it('sin sesiones invita a practicar', async () => {
    const user = userEvent.setup();
    renderDashboard({
      pronunciation: { sessionsCompleted: 0, excellentTotal: 0, activeSessionId: null },
    });

    const link = await openPronunciation(user);
    expect(link).toHaveAccessibleName('Pronunciar Escucha el modelo y dilo en voz alta');
    expect(link).toHaveAttribute('href', '/pronunciation');
  });
});
