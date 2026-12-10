import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test/render';
import { routes } from './routes';

const renderAt = (path: string) => renderWithProviders(null, { route: path, routes });

describe('rutas', () => {
  it('muestra la cabecera y la pantalla de estado en "/"', async () => {
    renderAt('/');

    expect(screen.getByRole('link', { name: 'Fluento' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Estado del sistema' })).toBeInTheDocument();
    expect(await screen.findByText('Todo listo')).toBeInTheDocument();
  });

  it('muestra "No encontrado" en una ruta desconocida y enlaza al inicio', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/no-existe');

    expect(screen.getByRole('heading', { name: 'No encontrado' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Volver al inicio' }));
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('heading', { name: 'Estado del sistema' })).toBeInTheDocument();
    expect(await screen.findByText('Todo listo')).toBeInTheDocument();
  });
});
