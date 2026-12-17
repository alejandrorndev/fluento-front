import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RouteObject } from 'react-router';
import { renderWithProviders } from '@/test/render';
import { AppShell } from './AppShell';
import { NAV_ITEMS, type NavItem } from './nav-items';

/** Páginas mínimas: las pruebas de la navegación no dependen de la API de cada pantalla. */
function shellRoutes(navItems?: NavItem[]): RouteObject[] {
  const page = (title: string) => <h1>{title}</h1>;
  return [
    {
      element: <AppShell navItems={navItems} />,
      children: [
        { index: true, element: page('Panel') },
        { path: 'study', element: page('Estudio') },
        { path: 'vocabulary', element: page('Vocabulario') },
        { path: 'survival', element: page('Juego') },
        { path: 'grammar', element: page('Gramática') },
        { path: 'dialogues', element: page('Diálogos') },
        { path: 'stories', element: page('Historias') },
        { path: 'listening', element: page('Escuchar') },
        { path: 'pronunciation', element: page('Pronunciar') },
        { path: 'achievements', element: page('Logros') },
        { path: 'settings', element: page('Ajustes') },
        { path: 'status', element: page('Estado') },
      ],
    },
  ];
}

const renderShell = (route = '/', navItems?: NavItem[]) =>
  renderWithProviders(null, { route, routes: shellRoutes(navItems) });

/** Simula el ancho de la ventana para las media queries de la navegación. */
function mockViewport(width: number) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string): MediaQueryList => {
      const min = /min-width:\s*(\d+)px/.exec(query);
      return {
        matches: min ? width >= Number(min[1]) : false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      };
    },
  });
}

/** Solo las cuatro pestañas fijas: "Más" no lleva lista de secciones. */
const fourSections = NAV_ITEMS.slice(0, 4);

describe('AppShell', () => {
  // La simulación de `matchMedia` de `src/test/setup.ts` (ningún punto de quiebre se cumple: celular).
  const defaultMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia')!;
  afterEach(() => {
    Object.defineProperty(window, 'matchMedia', defaultMatchMedia);
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('una sola navegación con un enlace por sección y su nombre completo como nombre accesible', async () => {
    renderShell('/');

    const nav = screen.getByRole('navigation', { name: 'Principal' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/',
      '/study',
      '/vocabulary',
      '/survival',
      '/grammar',
      '/dialogues',
      '/stories',
      '/listening',
      '/pronunciation',
      '/achievements',
      '/settings',
    ]);
    // En el celular se ven "Palabras" y "Jugar", pero el nombre accesible sigue siendo el completo.
    expect(within(nav).getByRole('link', { name: 'Mi vocabulario' })).toHaveTextContent('Palabras');
    expect(within(nav).getByRole('link', { name: 'Supervivencia' })).toHaveTextContent('Jugar');
    expect(within(nav).getByRole('button', { name: 'Más' })).toHaveAttribute(
      'aria-haspopup',
      'dialog',
    );
    expect(await screen.findByRole('group', { name: 'Tus estadísticas' })).toBeInTheDocument();
  });

  it('marca con aria-current solo la sección activa, también en sus subrutas', async () => {
    const user = userEvent.setup();
    const { router } = renderShell('/study');
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    const home = within(nav).getByRole('link', { name: 'Inicio' });
    const study = within(nav).getByRole('link', { name: 'Estudiar' });

    expect(study).toHaveAttribute('aria-current', 'page');
    expect(home).not.toHaveAttribute('aria-current');

    await user.click(home);

    expect(router.state.location.pathname).toBe('/');
    expect(home).toHaveAttribute('aria-current', 'page');
    expect(study).not.toHaveAttribute('aria-current');
    expect(await screen.findByRole('group', { name: 'Tus estadísticas' })).toBeInTheDocument();
  });

  it('el enlace "Saltar al contenido" lleva el foco al contenido principal', async () => {
    const user = userEvent.setup();
    renderShell('/');

    await user.tab();
    const skip = screen.getByRole('link', { name: 'Saltar al contenido' });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute('href', '#contenido');

    await user.click(skip);

    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'contenido');
    expect(main).toHaveFocus();
    expect(await screen.findByRole('group', { name: 'Tus estadísticas' })).toBeInTheDocument();
  });

  it('"Más" abre una hoja con el tema y el estado; Escape la cierra y el foco vuelve al botón', async () => {
    const user = userEvent.setup();
    renderShell('/', fourSections);
    const more = screen.getByRole('button', { name: 'Más' });
    expect(more).toHaveAttribute('aria-expanded', 'false');

    await user.click(more);

    const sheet = screen.getByRole('dialog', { name: 'Más' });
    expect(more).toHaveAttribute('aria-expanded', 'true');
    expect(within(sheet).getByRole('button', { name: 'Activar modo oscuro' })).toBeInTheDocument();
    expect(within(sheet).getByRole('link', { name: 'Estado del sistema' })).toHaveAttribute(
      'href',
      '/status',
    );
    // Con cuatro secciones todas caben abajo: no hay lista de secciones de sobra.
    expect(within(sheet).queryByRole('heading', { name: 'Secciones' })).not.toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(more).toHaveFocus();
    expect(await screen.findByRole('group', { name: 'Tus estadísticas' })).toBeInTheDocument();
  });

  it('el foco queda atrapado dentro de la hoja "Más"', async () => {
    const user = userEvent.setup();
    renderShell('/', fourSections);

    await user.click(screen.getByRole('button', { name: 'Más' }));
    const sheet = screen.getByRole('dialog', { name: 'Más' });
    const close = within(sheet).getByRole('button', { name: 'Cerrar' });
    const status = within(sheet).getByRole('link', { name: 'Estado del sistema' });

    await user.tab();
    expect(close).toHaveFocus();
    await user.tab();
    await user.tab();
    expect(status).toHaveFocus();
    await user.tab();
    const logout = within(sheet).getByRole('button', { name: 'Cerrar sesión' });
    expect(logout).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus();
    await user.tab({ shift: true });
    expect(logout).toHaveFocus();
    expect(await screen.findByRole('group', { name: 'Tus estadísticas' })).toBeInTheDocument();
  });

  it('un enlace de la hoja navega y la cierra', async () => {
    const user = userEvent.setup();
    const { router } = renderShell('/');

    await user.click(screen.getByRole('button', { name: 'Más' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Más' })).getByRole('link', {
        name: 'Estado del sistema',
      }),
    );

    expect(router.state.location.pathname).toBe('/status');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Estado' })).toBeInTheDocument();
    expect(await screen.findByRole('group', { name: 'Tus estadísticas' })).toBeInTheDocument();
  });

  it('Gramática, Diálogos, Historias y Logros (de la quinta en adelante) también están en "Más" y lo marcan activo', async () => {
    const user = userEvent.setup();
    const { router } = renderShell('/achievements');
    const nav = screen.getByRole('navigation', { name: 'Principal' });

    // El menú lateral las muestra todas; en el celular las cuatro últimas se ocultan con CSS.
    expect(within(nav).getAllByRole('link')).toHaveLength(NAV_ITEMS.length);
    for (const name of ['Gramática', 'Diálogos', 'Historias', 'Escuchar', 'Pronunciar', 'Logros']) {
      expect(within(nav).getByRole('link', { name }).closest('li')).toHaveClass('max-sm:hidden');
    }
    expect(within(nav).getByRole('link', { name: 'Inicio' }).closest('li')).not.toHaveClass(
      'max-sm:hidden',
    );
    // Riel (desde 640 px): con poco alto (celular en horizontal) se desplaza para llegar a todas.
    expect(nav).toHaveClass('sm:min-h-0', 'sm:short-rail:overflow-y-auto', 'lg:overflow-y-auto');

    await user.click(within(nav).getByRole('button', { name: 'Más' }));
    const sheet = screen.getByRole('dialog', { name: 'Más' });
    const sections = within(sheet).getByRole('region', { name: 'Secciones' });
    expect(within(sections).getByRole('link', { name: 'Logros' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    expect(within(sections).getByRole('link', { name: 'Gramática' })).toHaveAttribute(
      'href',
      '/grammar',
    );

    expect(within(sections).getByRole('link', { name: 'Diálogos' })).toHaveAttribute(
      'href',
      '/dialogues',
    );

    expect(within(sections).getByRole('link', { name: 'Pronunciar' })).toHaveAttribute(
      'href',
      '/pronunciation',
    );

    await user.click(within(sections).getByRole('link', { name: 'Historias' }));

    expect(router.state.location.pathname).toBe('/stories');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('group', { name: 'Tus estadísticas' })).toBeInTheDocument();
  });

  it('en tablet el tema va en la barra superior; en computador, racha y tema van al menú lateral', async () => {
    mockViewport(768);
    const { unmount } = renderShell('/');
    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('button', { name: 'Activar modo oscuro' })).toBeInTheDocument();
    expect(await within(banner).findByRole('group', { name: 'Tus estadísticas' })).toBeVisible();
    unmount();

    mockViewport(1280);
    renderShell('/');
    const topBar = screen.getByRole('banner');
    expect(within(topBar).queryByRole('button')).not.toBeInTheDocument();
    expect(within(topBar).queryByRole('group')).not.toBeInTheDocument();
    // Una sola instancia de cada control: nada duplicado para los lectores de pantalla.
    expect(screen.getAllByRole('button', { name: 'Activar modo oscuro' })).toHaveLength(1);
    expect(await screen.findAllByRole('group', { name: 'Tus estadísticas' })).toHaveLength(1);
    expect(screen.getAllByRole('link', { name: 'Estado del sistema' })).toHaveLength(1);
  });
});
