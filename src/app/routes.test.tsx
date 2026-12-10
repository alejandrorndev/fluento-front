import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from './routes';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

describe('rutas', () => {
  it('muestra la cabecera y la pantalla de estado en "/"', () => {
    renderAt('/');

    expect(screen.getByRole('link', { name: 'Fluento' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Estado del sistema' })).toBeInTheDocument();
  });

  it('muestra "No encontrado" en una ruta desconocida y enlaza al inicio', async () => {
    const user = userEvent.setup();
    const router = renderAt('/no-existe');

    expect(screen.getByRole('heading', { name: 'No encontrado' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Volver al inicio' }));
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('heading', { name: 'Estado del sistema' })).toBeInTheDocument();
  });
});
