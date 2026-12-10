import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test/render';
import { routes } from './routes';

const renderAt = (path: string) => renderWithProviders(null, { route: path, routes });

describe('rutas', () => {
  it('muestra la navegación y el panel en "/"', async () => {
    renderAt('/');

    expect(screen.getByRole('link', { name: 'Fluento' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'contenido');
    expect(await screen.findByRole('heading', { name: '¡Hola, Estudiante!' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Estado del sistema' })).not.toBeInTheDocument();
  });

  it('la cabecera muestra el ícono de la marca junto al nombre, sin repetir "Fluento"', async () => {
    renderAt('/');

    const brand = screen.getByRole('link', { name: 'Fluento' });
    // alt="" lo deja fuera del árbol accesible: el nombre del enlace sigue siendo solo "Fluento".
    const logo = within(brand).getByRole('presentation');
    expect(logo.tagName).toBe('IMG');
    expect(logo).toHaveAttribute('src', '/favicon.svg');
    expect(logo).toHaveAttribute('alt', '');
    expect(await screen.findByRole('heading', { name: '¡Hola, Estudiante!' })).toBeInTheDocument();
  });

  it('el enlace "Estado del sistema" del menú lateral lleva a la pantalla de estado en "/status"', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/');

    await user.click(screen.getByRole('link', { name: 'Estado del sistema' }));

    expect(router.state.location.pathname).toBe('/status');
    expect(screen.getByRole('heading', { name: 'Estado del sistema' })).toBeInTheDocument();
    expect(await screen.findByText('Todo listo')).toBeInTheDocument();
  });

  it('la navegación destaca el enlace de la ruta activa', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    const home = within(nav).getByRole('link', { name: 'Inicio' });
    const vocabulary = within(nav).getByRole('link', { name: 'Mi vocabulario' });

    expect(home).toHaveAttribute('aria-current', 'page');
    expect(vocabulary).not.toHaveAttribute('aria-current');
    expect(within(nav).getByRole('link', { name: 'Estudiar' })).toHaveAttribute('href', '/study');
    expect(await screen.findByRole('heading', { name: '¡Hola, Estudiante!' })).toBeInTheDocument();

    await user.click(vocabulary);

    expect(router.state.location.pathname).toBe('/vocabulary');
    expect(screen.getByRole('heading', { name: 'Mi vocabulario' })).toBeInTheDocument();
    expect(vocabulary).toHaveAttribute('aria-current', 'page');
    expect(home).not.toHaveAttribute('aria-current');
    expect(await screen.findByRole('article', { name: 'postpone' })).toBeInTheDocument();
  });

  it('muestra "No encontrado" en una ruta desconocida y enlaza al inicio', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/no-existe');

    expect(screen.getByRole('heading', { name: 'No encontrado' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Volver al inicio' }));
    expect(router.state.location.pathname).toBe('/');
    expect(await screen.findByRole('heading', { name: '¡Hola, Estudiante!' })).toBeInTheDocument();
  });
});
