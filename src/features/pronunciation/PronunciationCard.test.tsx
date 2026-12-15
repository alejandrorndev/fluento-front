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

const card = () => screen.findByRole('region', { name: 'Pronunciar' });

describe('tarjeta "Pronunciar" del panel', () => {
  it('muestra las sesiones completadas y los ítems excelentes, y lleva a practicar', async () => {
    const user = userEvent.setup();
    const { router } = renderDashboard();

    const region = await card();
    expect(region).toHaveTextContent('3 sesiones · 14 ítems excelentes');

    await user.click(within(region).getByRole('link', { name: 'Practicar' }));

    expect(router.state.location.pathname).toBe('/pronunciation');
  });

  it('usa el singular con una sesión y un ítem excelente', async () => {
    renderDashboard({
      pronunciation: { sessionsCompleted: 1, excellentTotal: 1, activeSessionId: null },
    });

    expect(await card()).toHaveTextContent('1 sesión · 1 ítem excelente');
  });

  it('sin sesiones invita a practicar', async () => {
    renderDashboard({
      pronunciation: { sessionsCompleted: 0, excellentTotal: 0, activeSessionId: null },
    });

    const region = await card();
    expect(region).toHaveTextContent('Escucha el modelo y dilo en voz alta.');
    expect(within(region).getByRole('link', { name: 'Practicar' })).toHaveAttribute(
      'href',
      '/pronunciation',
    );
  });
});
