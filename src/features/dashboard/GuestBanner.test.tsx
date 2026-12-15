import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CREATE_ACCOUNT_PATH } from '@/features/account/account-paths';
import type { SessionUserDto } from '@/features/auth/api-types';
import { guestMe, meHandler, registeredMe } from '@/test/fixtures/auth';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { DashboardPage } from './DashboardPage';
import { GuestBanner } from './GuestBanner';
import { GUEST_BANNER_DISMISSED_UNTIL_KEY, GUEST_BANNER_SNOOZE_MS } from './guest-banner-storage';

const T0 = Date.UTC(2026, 11, 15, 12);
const DAY = 24 * 60 * 60 * 1000;
const ana: SessionUserDto = { ...guestMe, name: 'Ana' };

const renderBanner = (me: SessionUserDto, now = T0) =>
  renderWithProviders(<GuestBanner now={() => now} />, { me });

const banner = () => screen.queryByRole('region', { name: /Guarda tu progreso/ });

describe('aviso para invitados del panel', () => {
  beforeEach(() => localStorage.clear());

  it('se muestra a un invitado con su nombre', () => {
    renderBanner(ana);

    expect(banner()).toHaveTextContent(
      'Guarda tu progreso, Ana: crea tu cuenta para no perderlo si cambias de navegador.',
    );
  });

  it('no se muestra a un usuario registrado', () => {
    renderBanner(registeredMe);

    expect(banner()).not.toBeInTheDocument();
  });

  it('tiene el botón "Crear cuenta"', () => {
    renderBanner(ana);

    expect(screen.getByRole('link', { name: 'Crear cuenta' })).toHaveAttribute(
      'href',
      CREATE_ACCOUNT_PATH,
    );
  });

  it('"Ahora no" lo oculta y guarda la fecha 7 días después', async () => {
    const user = userEvent.setup();
    renderBanner(ana);

    await user.click(screen.getByRole('button', { name: 'Ahora no' }));

    expect(banner()).not.toBeInTheDocument();
    expect(localStorage.getItem(GUEST_BANNER_DISMISSED_UNTIL_KEY)).toBe(
      String(T0 + GUEST_BANNER_SNOOZE_MS),
    );
  });

  it('sigue oculto antes de los 7 días y vuelve a salir después', () => {
    localStorage.setItem(GUEST_BANNER_DISMISSED_UNTIL_KEY, String(T0 + 7 * DAY));

    const sixDays = renderBanner(ana, T0 + 6 * DAY);
    expect(banner()).not.toBeInTheDocument();
    sixDays.unmount();

    renderBanner(ana, T0 + 7 * DAY);
    expect(banner()).toBeInTheDocument();
  });

  it('un valor inválido en localStorage no lo oculta', () => {
    localStorage.setItem(GUEST_BANNER_DISMISSED_UNTIL_KEY, 'basura');

    renderBanner(ana);

    expect(banner()).toBeInTheDocument();
  });

  describe('en el panel', () => {
    const renderDashboard = () =>
      renderWithProviders(null, {
        route: '/',
        me: 'server',
        routes: [
          { path: '/', element: <DashboardPage /> },
          { path: CREATE_ACCOUNT_PATH, element: <p>Formulario de cuenta</p> },
        ],
      });

    it('sale para un invitado y "Crear cuenta" lleva al formulario', async () => {
      server.use(meHandler(guestMe));
      const user = userEvent.setup();
      renderDashboard();

      const region = await screen.findByRole('region', { name: /Guarda tu progreso/ });
      await user.click(screen.getByRole('link', { name: 'Crear cuenta' }));

      expect(region).not.toBeInTheDocument();
      expect(screen.getByText('Formulario de cuenta')).toBeInTheDocument();
    });

    it('un registrado no lo ve', async () => {
      server.use(meHandler(registeredMe));
      const { queryClient } = renderDashboard();

      expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
      await queryClient.refetchQueries();
      expect(banner()).not.toBeInTheDocument();
    });
  });
});
