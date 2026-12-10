import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppProviders } from './providers';
import { routes } from './routes';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return router;
}

describe('rutas', () => {
  beforeEach(() => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() => Promise.resolve(Response.json({ status: 'ok', database: 'up' })));
  });

  it('muestra la cabecera y la pantalla de estado en "/"', async () => {
    renderAt('/');

    expect(screen.getByRole('link', { name: 'Fluento' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Estado del sistema' })).toBeInTheDocument();
    expect(await screen.findByText('Todo listo')).toBeInTheDocument();
  });

  it('muestra "No encontrado" en una ruta desconocida y enlaza al inicio', async () => {
    const user = userEvent.setup();
    const router = renderAt('/no-existe');

    expect(screen.getByRole('heading', { name: 'No encontrado' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Volver al inicio' }));
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('heading', { name: 'Estado del sistema' })).toBeInTheDocument();
    expect(await screen.findByText('Todo listo')).toBeInTheDocument();
  });
});
