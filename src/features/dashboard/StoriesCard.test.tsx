import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { routes } from '@/app/routes';
import { dashboardResolver, type DashboardOverrides } from '@/test/fixtures/dashboard';
import { createStoriesApi } from '@/test/fixtures/stories';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';

const renderDashboard = (overrides: DashboardOverrides = {}) => {
  server.use(
    ...createStoriesApi().handlers,
    http.get(apiUrl('/dashboard'), dashboardResolver(overrides)),
  );
  return renderWithProviders(null, { route: '/', routes });
};

const card = () => screen.findByRole('region', { name: 'Historias' });

describe('tarjeta "Historias" del panel', () => {
  it('muestra los finales descubiertos y la siguiente historia, y lleva a ella', async () => {
    const user = userEvent.setup();
    const { router } = renderDashboard();

    const region = await card();
    expect(region).toHaveTextContent('1/18');
    expect(
      within(region).getByRole('progressbar', { name: 'Finales descubiertos' }),
    ).toHaveAttribute('aria-valuetext', '1 de 18 finales');
    expect(region).toHaveTextContent('Siguiente');
    expect(region).toHaveTextContent('La excursión a la montaña');

    await user.click(
      within(region).getByRole('link', { name: 'Leer la historia: La excursión a la montaña' }),
    );

    expect(router.state.location.pathname).toBe('/stories/the-mountain-trip');
  });

  it('sin finales descubiertos invita a empezar', async () => {
    renderDashboard({
      stories: {
        endingsFound: 0,
        endingsTotal: 18,
        next: { slug: 'first-day-at-work', title: 'Primer día de trabajo', isChallenge: false },
      },
    });

    const region = await card();
    expect(region).toHaveTextContent('Empieza por');
    expect(
      within(region).getByRole('link', { name: 'Leer la historia: Primer día de trabajo' }),
    ).toHaveAttribute('href', '/stories/first-day-at-work');
  });

  it('con todos los finales descubiertos lo celebra y enlaza a la lista', async () => {
    renderDashboard({ stories: { endingsFound: 18, endingsTotal: 18, next: null } });

    const region = await card();
    expect(region).toHaveTextContent('¡Descubriste todos los finales!');
    expect(within(region).getByRole('link', { name: 'Ver historias' })).toHaveAttribute(
      'href',
      '/stories',
    );
  });

  it('sin historias no celebra nada', async () => {
    renderDashboard({ stories: { endingsFound: 0, endingsTotal: 0, next: null } });

    const region = await card();
    expect(region).toHaveTextContent('Pronto habrá historias para leer.');
    expect(region).not.toHaveTextContent('¡Descubriste');
  });
});
