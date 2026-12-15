import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import type { SessionUserDto } from '@/features/auth/api-types';
import { meQueryKey } from '@/features/auth/session';
import { guestMe, meHandler, registeredMe } from '@/test/fixtures/auth';
import { accountError, createProfileAccountApi } from '@/test/fixtures/profile-account';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { AccountSection } from './AccountSection';

type User = ReturnType<typeof userEvent.setup>;

function setup(me: SessionUserDto) {
  const api = createProfileAccountApi(me);
  server.use(meHandler(me), ...api.handlers);
  const user = userEvent.setup();
  const view = renderWithProviders(null, {
    route: '/settings',
    me,
    routes: [
      { path: '/settings', element: <AccountSection /> },
      { path: '/', element: <p>Inicio</p> },
      { path: '/account/create', element: <p>Alta de cuenta</p> },
    ],
  });
  return { api, user, ...view };
}

const section = () => screen.getByRole('region', { name: 'Cuenta' });
const dialog = () => screen.getByRole('dialog');
const field = (label: string) => within(dialog()).getByLabelText(label);
async function type(user: User, element: HTMLElement, text: string) {
  await user.click(element);
  await user.paste(text);
}
const openDialog = async (user: User, name: string) => {
  await user.click(within(section()).getByRole('button', { name }));
  const opened = dialog();
  // El foco entra al diálogo al abrirse.
  expect(opened.contains(document.activeElement)).toBe(true);
  return opened;
};

describe('Perfil → Cuenta: nombre', () => {
  it.each([
    ['registrado', registeredMe],
    ['invitado', guestMe],
  ])('como %s edita el nombre en línea con PATCH /me', async (_kind, me) => {
    const { api, user, queryClient } = setup(me);
    expect(within(section()).getByText(me.name)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Editar nombre' }));
    const input = screen.getByRole('textbox', { name: 'Nombre' });
    expect(input).toHaveFocus();
    await user.clear(input);
    await user.type(input, '  Ana María  ');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Nombre guardado.')).toBeInTheDocument();
    expect(screen.getByText('Ana María')).toBeInTheDocument();
    expect(api.calls('PATCH', '/me')).toEqual([
      { method: 'PATCH', path: '/me', body: { name: 'Ana María' } },
    ]);
    expect(queryClient.getQueryData<SessionUserDto>(meQueryKey)?.name).toBe('Ana María');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Editar nombre' })).toHaveFocus(),
    );
  });

  it('valida el nombre, Escape cancela y muestra el error de validación del back', async () => {
    const { api, user } = setup(registeredMe);
    await user.click(screen.getByRole('button', { name: 'Editar nombre' }));
    const input = screen.getByRole('textbox', { name: 'Nombre' });
    await user.clear(input);
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(input).toHaveAccessibleDescription(/Escribe tu nombre\./);
    await user.type(input, 'A');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(input).toHaveAccessibleDescription(/Usa al menos 2 caracteres\./);
    expect(api.requests).toHaveLength(0);

    server.use(
      http.patch(apiUrl('/me'), () =>
        accountError(400, 'VALIDATION_ERROR', 'Datos inválidos', [
          { field: 'name', messages: ['El nombre no es válido.'] },
        ]),
      ),
    );
    await user.type(input, 'na');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('El nombre no es válido.')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('textbox', { name: 'Nombre' })).not.toBeInTheDocument();
    expect(screen.getByText(registeredMe.name)).toBeInTheDocument();
  });
});

describe('Perfil → Cuenta: registrado', () => {
  it('muestra el correo y no las opciones de invitado', () => {
    setup(registeredMe);
    expect(within(section()).getByText(registeredMe.email!)).toBeInTheDocument();
    expect(screen.queryByText('Eres invitado')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Generar nuevo código' })).not.toBeInTheDocument();
  });

  it('cambia el correo con la contraseña actual', async () => {
    const { api, user } = setup(registeredMe);
    await openDialog(user, 'Cambiar correo');

    await user.click(within(dialog()).getByRole('button', { name: 'Cambiar correo' }));
    expect(field('Correo nuevo')).toHaveFocus();
    expect(field('Correo nuevo')).toHaveAccessibleDescription(/Escribe un correo válido\./);
    expect(field('Contraseña actual')).toHaveAccessibleDescription(
      /Escribe tu contraseña actual\./,
    );

    await type(user, field('Correo nuevo'), 'Nuevo@Example.com');
    await type(user, field('Contraseña actual'), 'secreta123');
    await user.click(within(dialog()).getByRole('button', { name: 'Cambiar correo' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('Listo. Tu correo ahora es nuevo@example.com.')).toBeInTheDocument();
    expect(within(section()).getByText('nuevo@example.com', { selector: 'p' })).toBeInTheDocument();
    expect(api.calls('PATCH', '/me/email')[0].body).toEqual({
      email: 'Nuevo@Example.com',
      currentPassword: 'secreta123',
    });
  });

  it.each([
    ['WRONG_PASSWORD', 403, 'Contraseña actual', 'La contraseña actual no es correcta.'],
    ['EMAIL_TAKEN', 409, 'Correo nuevo', 'Ese correo ya lo usa otra cuenta.'],
  ])('al cambiar el correo, %s marca su campo', async (code, status, label, message) => {
    const { user } = setup(registeredMe);
    server.use(http.patch(apiUrl('/me/email'), () => accountError(status, code)));
    await openDialog(user, 'Cambiar correo');
    await type(user, field('Correo nuevo'), 'otro@example.com');
    await type(user, field('Contraseña actual'), 'mala');
    await user.click(within(dialog()).getByRole('button', { name: 'Cambiar correo' }));

    await waitFor(() => expect(field(label)).toHaveAccessibleDescription(message));
    expect(field(label)).toHaveFocus();
    expect(field(label)).toHaveAttribute('aria-invalid', 'true');
  });

  it('al cambiar el correo, NOT_REGISTERED y la validación del back se muestran', async () => {
    const { user } = setup(registeredMe);
    server.use(http.patch(apiUrl('/me/email'), () => accountError(409, 'NOT_REGISTERED')));
    await openDialog(user, 'Cambiar correo');
    await type(user, field('Correo nuevo'), 'otro@example.com');
    await type(user, field('Contraseña actual'), 'secreta123');
    await user.click(within(dialog()).getByRole('button', { name: 'Cambiar correo' }));
    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(
      'Esta opción es solo para cuentas con correo. Crea tu cuenta primero.',
    );

    server.use(
      http.patch(apiUrl('/me/email'), () =>
        accountError(400, 'VALIDATION_ERROR', 'Datos inválidos', [
          { field: 'email', messages: ['email must be an email'] },
        ]),
      ),
    );
    await user.click(within(dialog()).getByRole('button', { name: 'Cambiar correo' }));
    await waitFor(() =>
      expect(field('Correo nuevo')).toHaveAccessibleDescription('email must be an email'),
    );
  });

  it('cambia la contraseña y avisa que se cerraron los otros dispositivos', async () => {
    const { api, user } = setup(registeredMe);
    await openDialog(user, 'Cambiar contraseña');
    await type(user, field('Contraseña actual'), 'secreta123');
    await type(user, field('Contraseña nueva'), 'corta');
    await type(user, field('Confirma la contraseña nueva'), 'distinta');
    await user.click(within(dialog()).getByRole('button', { name: 'Cambiar contraseña' }));
    expect(field('Contraseña nueva')).toHaveAccessibleDescription(/Usa al menos 8 caracteres\./);
    expect(field('Confirma la contraseña nueva')).toHaveAccessibleDescription(
      /Las contraseñas no coinciden\./,
    );
    expect(api.requests).toHaveLength(0);

    await user.clear(field('Contraseña nueva'));
    await type(user, field('Contraseña nueva'), 'muy-secreta-1');
    await user.clear(field('Confirma la contraseña nueva'));
    await type(user, field('Confirma la contraseña nueva'), 'muy-secreta-1');
    await user.click(within(dialog()).getByRole('button', { name: 'Cambiar contraseña' }));

    expect(
      await screen.findByText('Contraseña cambiada. Cerramos la sesión en tus otros dispositivos.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.calls('PATCH', '/me/password')[0].body).toEqual({
      currentPassword: 'secreta123',
      newPassword: 'muy-secreta-1',
    });
  });

  it('al cambiar la contraseña, WRONG_PASSWORD marca la contraseña actual', async () => {
    const { user } = setup(registeredMe);
    server.use(http.patch(apiUrl('/me/password'), () => accountError(403, 'WRONG_PASSWORD')));
    await openDialog(user, 'Cambiar contraseña');
    await type(user, field('Contraseña actual'), 'mala');
    await type(user, field('Contraseña nueva'), 'muy-secreta-1');
    await type(user, field('Confirma la contraseña nueva'), 'muy-secreta-1');
    await user.click(within(dialog()).getByRole('button', { name: 'Cambiar contraseña' }));
    await waitFor(() =>
      expect(field('Contraseña actual')).toHaveAccessibleDescription(
        'La contraseña actual no es correcta.',
      ),
    );
    expect(field('Contraseña actual')).toHaveFocus();
  });
});

describe('Perfil → Cuenta: invitado', () => {
  it('explica qué es ser invitado y ofrece crear cuenta', async () => {
    const { user, router } = setup(guestMe);
    expect(within(section()).getByRole('heading', { name: 'Eres invitado' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cambiar correo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cambiar contraseña' })).not.toBeInTheDocument();

    await user.click(within(section()).getByRole('link', { name: 'Crear cuenta' }));
    expect(await screen.findByText('Alta de cuenta')).toBeInTheDocument();
    expect(router.state.location.state).toEqual({ from: '/settings' });
  });

  it('genera un código nuevo: avisa, lo muestra con "Copiar" y al cerrar lo olvida', async () => {
    const { api, user } = setup(guestMe);
    const opened = await openDialog(user, 'Generar nuevo código');
    expect(opened).toHaveTextContent('Tu código actual dejará de funcionar');
    await user.click(within(opened).getByRole('button', { name: 'Generar nuevo código' }));

    expect(await within(dialog()).findByText('luna-tigre-47')).toBeInTheDocument();
    expect(
      within(dialog()).getByText('El código anterior ya no sirve. Usa este para volver.'),
    ).toBeInTheDocument();
    expect(within(dialog()).getByRole('button', { name: 'Copiar' })).toBeInTheDocument();
    expect(api.calls('POST', '/me/recovery-code')).toHaveLength(1);

    await user.click(within(dialog()).getByRole('button', { name: 'Listo, guardé mi código' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await openDialog(user, 'Generar nuevo código');
    expect(screen.queryByText('luna-tigre-47')).not.toBeInTheDocument();
  });

  it('al generar el código, ALREADY_REGISTERED se explica', async () => {
    const { user } = setup(guestMe);
    server.use(
      http.post(apiUrl('/me/recovery-code'), () => accountError(409, 'ALREADY_REGISTERED')),
    );
    await openDialog(user, 'Generar nuevo código');
    await user.click(within(dialog()).getByRole('button', { name: 'Generar nuevo código' }));
    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(
      'Ya tienes cuenta: entras con tu correo y no necesitas código.',
    );
  });
});

describe('Perfil → Cuenta: sesiones', () => {
  it.each([
    ['registrado', registeredMe, 'Para volver, entra con tu correo y tu contraseña.'],
    ['invitado', guestMe, 'Sin cuenta, para volver necesitarás tu código de recuperación.'],
  ])(
    'como %s cierra sesión en todos los dispositivos y vuelve a la Bienvenida',
    async (_kind, me, hint) => {
      const { api, user, router, queryClient } = setup(me);
      expect(within(section()).getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
      const opened = await openDialog(user, 'Cerrar sesión en todos los dispositivos');
      expect(opened).toHaveTextContent(hint);
      await user.click(within(opened).getByRole('button', { name: 'Cerrar todas' }));

      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(api.calls('POST', '/auth/logout-all')).toHaveLength(1);
      expect(queryClient.getQueryData(meQueryKey)).toBeNull();
    },
  );
});

describe('Perfil → Cuenta: borrar cuenta', () => {
  it('el botón es destructivo y el aviso dice que se borra todo el progreso', async () => {
    const { user } = setup(registeredMe);
    const zone = screen.getByRole('region', { name: 'Zona de peligro' });
    expect(within(zone).getByRole('button', { name: 'Borrar cuenta' })).toHaveClass('bg-error');
    const opened = await openDialog(user, 'Borrar cuenta');
    expect(opened).toHaveTextContent('Se borrará todo tu progreso.');
    expect(within(opened).getByRole('button', { name: 'Borrar mi cuenta' })).toHaveClass(
      'bg-error',
    );
  });

  it('un registrado confirma con su contraseña; WRONG_PASSWORD la marca', async () => {
    const { api, user, router, queryClient } = setup(registeredMe);
    await openDialog(user, 'Borrar cuenta');
    const password = field('Escribe tu contraseña para confirmar');
    await user.click(within(dialog()).getByRole('button', { name: 'Borrar mi cuenta' }));
    expect(password).toHaveAccessibleDescription('Escribe tu contraseña.');
    expect(api.requests).toHaveLength(0);

    server.use(http.delete(apiUrl('/me'), () => accountError(403, 'WRONG_PASSWORD')));
    await type(user, password, 'mala');
    await user.click(within(dialog()).getByRole('button', { name: 'Borrar mi cuenta' }));
    await waitFor(() =>
      expect(password).toHaveAccessibleDescription('La contraseña actual no es correcta.'),
    );
    expect(router.state.location.pathname).toBe('/settings');

    server.use(...api.handlers);
    await user.clear(password);
    await type(user, password, 'secreta123');
    await user.click(within(dialog()).getByRole('button', { name: 'Borrar mi cuenta' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(api.calls('DELETE', '/me')[0].body).toEqual({ password: 'secreta123' });
    expect(queryClient.getQueryData(meQueryKey)).toBeNull();
  });

  it('un invitado confirma escribiendo BORRAR', async () => {
    const { api, user, router, queryClient } = setup(guestMe);
    await openDialog(user, 'Borrar cuenta');
    const confirm = field('Escribe BORRAR para confirmar');
    await type(user, confirm, 'borrar');
    await user.click(within(dialog()).getByRole('button', { name: 'Borrar mi cuenta' }));
    expect(confirm).toHaveAccessibleDescription('Escribe BORRAR en mayúsculas para confirmar.');
    expect(confirm).toHaveFocus();
    expect(api.requests).toHaveLength(0);

    await user.clear(confirm);
    await type(user, confirm, 'BORRAR');
    await user.click(within(dialog()).getByRole('button', { name: 'Borrar mi cuenta' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(api.calls('DELETE', '/me')[0].body).toEqual({ confirm: 'BORRAR' });
    expect(queryClient.getQueryData(meQueryKey)).toBeNull();
  });

  it('un invitado ve el error de validación del back', async () => {
    const { user } = setup(guestMe);
    server.use(
      http.delete(apiUrl('/me'), () =>
        accountError(400, 'VALIDATION_ERROR', 'Datos inválidos', [
          { field: 'confirm', messages: ['confirm must be BORRAR'] },
        ]),
      ),
    );
    await openDialog(user, 'Borrar cuenta');
    await type(user, field('Escribe BORRAR para confirmar'), 'BORRAR');
    await user.click(within(dialog()).getByRole('button', { name: 'Borrar mi cuenta' }));
    await waitFor(() =>
      expect(field('Escribe BORRAR para confirmar')).toHaveAccessibleDescription(
        'confirm must be BORRAR',
      ),
    );
  });

  it('Cancelar cierra el diálogo y devuelve el foco al botón', async () => {
    const { user } = setup(guestMe);
    await openDialog(user, 'Borrar cuenta');
    await user.click(within(dialog()).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(section()).getByRole('button', { name: 'Borrar cuenta' })).toHaveFocus();
  });
});
