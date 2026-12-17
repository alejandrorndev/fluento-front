import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { routes } from '@/app/routes';
import { dashboardResolver, type DashboardOverrides } from '@/test/fixtures/dashboard';
import { createDialoguesApi } from '@/test/fixtures/dialogues';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';

const renderDashboard = (overrides: DashboardOverrides = {}) => {
  server.use(http.get(apiUrl('/dashboard'), dashboardResolver(overrides)));
  return renderWithProviders(null, { route: '/', routes });
};

const card = () => screen.findByRole('region', { name: 'Diálogos' });

describe('tarjeta "Diálogos" del panel', () => {
  it('muestra el progreso y el siguiente diálogo recomendado, y lleva a él', async () => {
    const user = userEvent.setup();
    server.use(...createDialoguesApi().handlers);
    const { router } = renderDashboard();

    const region = await card();
    expect(region).toHaveTextContent('2/12');
    expect(
      within(region).getByRole('progressbar', { name: 'Diálogos completados' }),
    ).toHaveAttribute('aria-valuetext', '2 de 12 diálogos');
    expect(region).toHaveTextContent('Siguiente · B1');
    expect(region).toHaveTextContent('Entrevista: preséntate');

    await user.click(
      within(region).getByRole('link', { name: 'Ir al diálogo: Entrevista: preséntate' }),
    );

    expect(router.state.location.pathname).toBe('/dialogues/job-interview-intro');
  });

  it('sin completar ninguno invita a empezar', async () => {
    renderDashboard({
      dialogues: {
        next: { slug: 'coffee-order', title: 'Pide un café', cefrLevel: 'A1', isChallenge: false },
        completed: 0,
        total: 12,
      },
    });

    const region = await card();
    expect(region).toHaveTextContent('Empieza por · A1');
    expect(
      within(region).getByRole('link', { name: 'Ir al diálogo: Pide un café' }),
    ).toHaveAttribute('href', '/dialogues/coffee-order');
  });

  it('con todos completados lo celebra y enlaza a la lista', async () => {
    renderDashboard({ dialogues: { next: null, completed: 12, total: 12 } });

    const region = await card();
    expect(region).toHaveTextContent('¡Completaste todos los diálogos!');
    expect(within(region).getByRole('link', { name: 'Ver diálogos' })).toHaveAttribute(
      'href',
      '/dialogues',
    );
  });
});
