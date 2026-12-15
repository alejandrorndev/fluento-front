import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { routes } from '@/app/routes';
import { dashboardResolver, type DashboardOverrides } from '@/test/fixtures/dashboard';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';

const renderDashboard = (overrides: DashboardOverrides = {}) => {
  server.use(http.get(apiUrl('/dashboard'), dashboardResolver(overrides)));
  return renderWithProviders(null, { route: '/', routes });
};

const card = () => screen.findByRole('region', { name: 'Escuchar' });

describe('tarjeta "Escuchar" del panel', () => {
  it('muestra las sesiones completadas y el mejor resultado, y "Practicar" lleva a Escuchar', async () => {
    const user = userEvent.setup();
    const { router } = renderDashboard({
      listening: { sessionsCompleted: 4, bestScore: 8, activeSessionId: null },
    });

    const region = await card();
    expect(region).toHaveTextContent('4 sesiones · Mejor resultado: 8/10');

    await user.click(within(region).getByRole('link', { name: 'Practicar' }));

    expect(router.state.location.pathname).toBe('/listening');
  });

  it('con una sesión usa el singular', async () => {
    renderDashboard({ listening: { sessionsCompleted: 1, bestScore: 10, activeSessionId: null } });

    expect(await card()).toHaveTextContent('1 sesión · Mejor resultado: 10/10');
  });

  it('sin sesiones invita a practicar', async () => {
    renderDashboard({
      listening: { sessionsCompleted: 0, bestScore: null, activeSessionId: null },
    });

    const region = await card();
    expect(region).toHaveTextContent('Escucha palabras que ya estudiaste');
    expect(region).not.toHaveTextContent('Mejor resultado');
    expect(within(region).getByRole('link', { name: 'Practicar' })).toHaveAttribute(
      'href',
      '/listening',
    );
  });
});
