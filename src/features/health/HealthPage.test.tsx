import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { healthOk } from '@/test/fixtures/health';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { HealthPage } from './HealthPage';

const healthUrl = apiUrl('/health');

describe('HealthPage', () => {
  it('muestra el esqueleto mientras carga', async () => {
    server.use(
      http.get(healthUrl, async () => {
        await delay('infinite');
        return HttpResponse.json(healthOk);
      }),
    );
    renderWithProviders(<HealthPage />);

    expect(await screen.findAllByTestId('skeleton')).not.toHaveLength(0);
    expect(screen.getByText('Comprobando el estado…')).toBeInTheDocument();
    expect(screen.queryByText('Todo listo')).not.toBeInTheDocument();
  });

  it('muestra "Todo listo" con la API y la base de datos arriba', async () => {
    renderWithProviders(<HealthPage />);

    expect(await screen.findByText('Todo listo')).toBeInTheDocument();
    expect(screen.getByText('En línea')).toBeInTheDocument();
    expect(screen.getByText('Conectada')).toBeInTheDocument();
    expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
  });

  it('muestra el error y, al reintentar con la API recuperada, pasa a "Todo listo"', async () => {
    server.use(
      http.get(
        healthUrl,
        () =>
          HttpResponse.json(
            {
              statusCode: 500,
              code: 'INTERNAL_ERROR',
              message: 'Ocurrió un error inesperado.',
            },
            { status: 500 },
          ),
        { once: true },
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<HealthPage />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Ocurrió un error inesperado.');

    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Todo listo')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('muestra el error de red con su mensaje en español', async () => {
    server.use(http.get(healthUrl, () => HttpResponse.error()));
    renderWithProviders(<HealthPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor.',
    );
  });

  it('con un 503 muestra el error indicando que la base de datos está caída', async () => {
    server.use(
      http.get(healthUrl, () =>
        HttpResponse.json(
          { status: 'error', database: 'down', version: '0.6.0', commit: 'a1b2c3d' },
          { status: 503 },
        ),
      ),
    );
    renderWithProviders(<HealthPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La API responde, pero la base de datos no está disponible.',
    );
    expect(screen.getByText('En línea')).toBeInTheDocument();
    expect(screen.getByText('Sin conexión')).toBeInTheDocument();
    expect(screen.queryByText('Todo listo')).not.toBeInTheDocument();
  });
});
