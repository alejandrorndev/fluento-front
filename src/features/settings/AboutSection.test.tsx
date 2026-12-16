import { screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { healthOk } from '@/test/fixtures/health';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { AboutSection } from './AboutSection';
import { SettingsPage } from './SettingsPage';

const healthUrl = apiUrl('/health');

function renderAbout() {
  renderWithProviders(<AboutSection />, { route: '/settings' });
  return screen.getByRole('region', { name: /Acerca de/ });
}

/** Valor (`dd`) del término (`dt`) con ese texto. */
function valueOf(panel: HTMLElement, term: string) {
  const dt = within(panel).getByText(term, { selector: 'dt' });
  return dt.nextElementSibling as HTMLElement;
}

afterEach(() => {
  Object.assign(globalThis, { __APP_COMMIT__: null });
});

describe('Ajustes: Acerca de', () => {
  it('aparece al final de Ajustes', () => {
    renderWithProviders(<SettingsPage />, { route: '/settings' });
    const voice = screen.getByRole('region', { name: /Voz/ });
    const about = screen.getByRole('region', { name: /Acerca de/ });
    expect(voice.compareDocumentPosition(about) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(about.parentElement?.lastElementChild).toBe(about);
  });

  it('muestra la versión de la app sin commit fuera de Vercel', () => {
    const panel = renderAbout();
    expect(valueOf(panel, 'App')).toHaveTextContent(`v${__APP_VERSION__}`);
  });

  it('muestra la versión de la app con el commit si el build lo trae', () => {
    Object.assign(globalThis, { __APP_COMMIT__: 'abcdef1' });
    const panel = renderAbout();
    expect(valueOf(panel, 'App')).toHaveTextContent(`v${__APP_VERSION__} · abcdef1`);
  });

  it('muestra "Consultando…" mientras el servidor responde', () => {
    server.use(
      http.get(healthUrl, async () => {
        await delay('infinite');
        return HttpResponse.json(healthOk);
      }),
    );
    const panel = renderAbout();
    expect(valueOf(panel, 'Servidor')).toHaveTextContent('Consultando…');
    // La app no depende del servidor.
    expect(valueOf(panel, 'App')).toHaveTextContent(`v${__APP_VERSION__}`);
  });

  it('muestra la versión y el commit del servidor', async () => {
    const panel = renderAbout();
    expect(await within(panel).findByText('a1b2c3d')).toBeInTheDocument();
    expect(valueOf(panel, 'Servidor')).toHaveTextContent(/^v0\.6\.0 · a1b2c3d$/);
  });

  it('muestra solo la versión del servidor si no trae commit', async () => {
    server.use(http.get(healthUrl, () => HttpResponse.json({ ...healthOk, commit: null })));
    const panel = renderAbout();
    await waitFor(() => expect(valueOf(panel, 'Servidor')).toHaveTextContent(/^v0\.6\.0$/));
  });

  it('muestra "No disponible" si el servidor falla', async () => {
    server.use(http.get(healthUrl, () => HttpResponse.error()));
    const panel = renderAbout();
    expect(await within(panel).findByText('No disponible')).toBeInTheDocument();
    expect(valueOf(panel, 'Servidor')).toHaveTextContent(/^No disponible$/);
  });

  it('muestra "No disponible" si el servidor no informa su versión', async () => {
    server.use(http.get(healthUrl, () => HttpResponse.json({ status: 'ok', database: 'up' })));
    const panel = renderAbout();
    expect(await within(panel).findByText('No disponible')).toBeInTheDocument();
  });
});
