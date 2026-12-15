import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAuthApi, guestMe, registeredMe } from '@/test/fixtures/auth';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import type { SessionUserDto } from './api-types';
import { LogoutButton } from './LogoutButton';
import { meQueryKey } from './session';

const WARNING = 'Sin cuenta, necesitarás tu código de recuperación para volver. ¿Salir?';

async function setup(me: SessionUserDto, props: Partial<Parameters<typeof LogoutButton>[0]> = {}) {
  const api = createAuthApi({ me });
  server.use(...api.handlers);
  const user = userEvent.setup();
  const onLoggedOut = jest.fn();
  const utils = renderWithProviders(<LogoutButton onLoggedOut={onLoggedOut} {...props} />, {
    me,
  });
  await screen.findByRole('button', { name: 'Cerrar sesión' });
  return { api, user, onLoggedOut, ...utils };
}

describe('LogoutButton', () => {
  it('un registrado cierra sesión directo y se vacía la sesión', async () => {
    const { api, user, onLoggedOut, queryClient } = await setup(registeredMe);

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    await waitFor(() => expect(onLoggedOut).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.requests.map((r) => r.path)).toEqual(['/auth/logout']);
    expect(queryClient.getQueryData(meQueryKey)).toBeNull();
  });

  it('un invitado ve el aviso y "Salir" cierra la sesión', async () => {
    const { api, user, onLoggedOut, queryClient } = await setup(guestMe);

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    const dialog = screen.getByRole('dialog', { name: '¿Cerrar sesión?' });
    expect(dialog).toHaveTextContent(WARNING);
    expect(api.requests).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Salir' }));

    await waitFor(() => expect(onLoggedOut).toHaveBeenCalledTimes(1));
    expect(api.requests.map((r) => r.path)).toEqual(['/auth/logout']);
    expect(queryClient.getQueryData(meQueryKey)).toBeNull();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('"Cancelar" cierra el aviso sin cerrar sesión y devuelve el foco', async () => {
    const { api, user, onLoggedOut } = await setup(guestMe);
    const trigger = screen.getByRole('button', { name: 'Cerrar sesión' });

    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(api.requests).toHaveLength(0);
    expect(onLoggedOut).not.toHaveBeenCalled();
  });

  it('"Crear cuenta" usa onCreateAccount si se da, sin cerrar sesión', async () => {
    const onCreateAccount = jest.fn();
    const { api, user } = await setup(guestMe, { onCreateAccount });

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(onCreateAccount).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.requests).toHaveLength(0);
  });

  it('sin onCreateAccount, "Crear cuenta" es un enlace a la página de crear cuenta', async () => {
    const onNavigate = jest.fn();
    const { user } = await setup(guestMe, { onNavigate });

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(screen.getByRole('link', { name: 'Crear cuenta' })).toHaveAttribute('href');
  });
});
