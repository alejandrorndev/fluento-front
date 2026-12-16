import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routes } from '@/app/routes';
import { createPasswordResetApi } from '@/test/fixtures/password-reset';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';

const TOKEN = 'tok_abc-123_XYZ';

/** La app completa sin sesión: las dos páginas van fuera del `AuthGate`, como `/login`. */
function renderAt(route: string, api = createPasswordResetApi()) {
  server.use(...api.handlers);
  const user = userEvent.setup();
  return { user, api, ...renderWithProviders(null, { route, routes, me: null }) };
}

async function fillPasswords(
  user: ReturnType<typeof userEvent.setup>,
  password: string,
  confirm = password,
) {
  await user.type(screen.getByLabelText('Contraseña nueva'), password);
  await user.type(screen.getByLabelText('Repite la contraseña'), confirm);
  await user.click(screen.getByRole('button', { name: 'Guardar contraseña' }));
}

describe('restablecer la contraseña por correo', () => {
  it('el login enlaza a "¿Olvidaste tu contraseña?"', async () => {
    const { user } = renderAt('/login');

    await user.click(screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' }));

    expect(
      await screen.findByRole('heading', { name: '¿Olvidaste tu contraseña?' }),
    ).toBeInTheDocument();
  });

  describe('/recuperar-contrasena', () => {
    it('pide el enlace con el correo normalizado y avisa de revisar el spam', async () => {
      const { user, api, router } = renderAt('/recuperar-contrasena');

      await user.type(screen.getByLabelText('Correo'), '  Ana@Example.com ');
      await user.click(screen.getByRole('button', { name: 'Enviarme el enlace' }));

      expect(await screen.findByRole('heading', { name: 'Revisa tu correo' })).toHaveFocus();
      expect(api.requests).toEqual([{ email: 'ana@example.com' }]);
      expect(screen.getByRole('status')).toHaveTextContent(
        'Si hay una cuenta con ana@example.com, te enviamos un enlace para restablecer tu contraseña. Caduca en 30 minutos.',
      );
      expect(screen.getByText('Revisa también tu carpeta de spam.')).toBeInTheDocument();

      await user.click(screen.getByRole('link', { name: 'Volver a iniciar sesión' }));
      expect(router.state.location.pathname).toBe('/login');
    });

    it('valida el correo antes de enviar', async () => {
      const { user, api } = renderAt('/recuperar-contrasena');

      await user.click(screen.getByRole('button', { name: 'Enviarme el enlace' }));

      expect(screen.getByText('Escribe tu correo.')).toBeInTheDocument();
      expect(screen.getByLabelText('Correo')).toHaveFocus();
      expect(api.requests).toHaveLength(0);
    });

    it('con 429 pide esperar sin salir del formulario', async () => {
      const { user } = renderAt(
        '/recuperar-contrasena',
        createPasswordResetApi({ request: { kind: 'rate-limited', retryAfterSeconds: 600 } }),
      );

      await user.type(screen.getByLabelText('Correo'), 'ana@example.com');
      await user.click(screen.getByRole('button', { name: 'Enviarme el enlace' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Ya pediste varios enlaces. Espera 10 minutos y vuelve a intentarlo.',
      );
      expect(
        screen.getByRole('heading', { name: '¿Olvidaste tu contraseña?' }),
      ).toBeInTheDocument();
    });

    it('recuerda que se puede entrar con el código de recuperación', async () => {
      const { user } = renderAt('/recuperar-contrasena');

      await user.click(screen.getByRole('link', { name: 'Entrar con mi código' }));

      expect(
        await screen.findByRole('heading', { name: 'Vuelve con tu código' }),
      ).toBeInTheDocument();
    });
  });

  describe('/restablecer-contrasena', () => {
    it('sin token explica que falta el enlace y ofrece pedir uno', async () => {
      const { user, router } = renderAt('/restablecer-contrasena');

      expect(screen.getByRole('heading', { name: 'Falta el enlace' })).toBeInTheDocument();
      await user.click(screen.getByRole('link', { name: 'Pedir un enlace' }));

      expect(router.state.location.pathname).toBe('/recuperar-contrasena');
    });

    it('quita el token de la URL al entrar', async () => {
      const { router } = renderAt(`/restablecer-contrasena?token=${TOKEN}`);

      await waitFor(() => expect(router.state.location.search).toBe(''));
      expect(router.state.location.pathname).toBe('/restablecer-contrasena');
      expect(
        screen.getByRole('heading', { name: 'Crea una contraseña nueva' }),
      ).toBeInTheDocument();
    });

    it('con token válido cambia la contraseña y lleva al login', async () => {
      const { user, api, router } = renderAt(`/restablecer-contrasena?token=${TOKEN}`);

      await fillPasswords(user, 'Nueva-clave-2026');

      expect(
        await screen.findByRole('heading', { name: '¡Listo! Tu contraseña cambió.' }),
      ).toHaveFocus();
      expect(screen.getByText('Inicia sesión con la nueva.')).toBeInTheDocument();
      expect(api.confirms).toEqual([{ token: TOKEN, newPassword: 'Nueva-clave-2026' }]);

      await user.click(screen.getByRole('link', { name: 'Iniciar sesión' }));
      expect(await screen.findByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/login');
    });

    it('con un token inválido o caducado ofrece pedir otro', async () => {
      const { user, router } = renderAt(
        `/restablecer-contrasena?token=${TOKEN}`,
        createPasswordResetApi({ confirm: { kind: 'invalid-token' } }),
      );

      await fillPasswords(user, 'Nueva-clave-2026');

      expect(
        await screen.findByRole('heading', { name: 'El enlace no es válido o ya caducó' }),
      ).toHaveFocus();
      await user.click(screen.getByRole('link', { name: 'Pedir otro enlace' }));
      expect(
        await screen.findByRole('heading', { name: '¿Olvidaste tu contraseña?' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/recuperar-contrasena');
    });

    it('con 429 pide esperar', async () => {
      const { user } = renderAt(
        `/restablecer-contrasena?token=${TOKEN}`,
        createPasswordResetApi({ confirm: { kind: 'rate-limited', retryAfterSeconds: 60 } }),
      );

      await fillPasswords(user, 'Nueva-clave-2026');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Demasiados intentos, espera 1 minuto.',
      );
    });

    it('muestra la fuerza de la contraseña y no envía una demasiado corta', async () => {
      const { user, api } = renderAt(`/restablecer-contrasena?token=${TOKEN}`);
      const password = screen.getByLabelText('Contraseña nueva');

      await user.type(password, 'abcdefgh');
      expect(password).toHaveAccessibleDescription(/Débil/);

      await user.clear(password);
      await fillPasswords(user, 'abc');

      expect(password).toHaveAccessibleDescription(
        /La contraseña debe tener al menos 8 caracteres\./,
      );
      expect(password).toHaveFocus();
      expect(api.confirms).toHaveLength(0);
    });

    it('avisa si las contraseñas no coinciden', async () => {
      const { user, api } = renderAt(`/restablecer-contrasena?token=${TOKEN}`);

      await fillPasswords(user, 'Nueva-clave-2026', 'Otra-clave-2026');

      expect(screen.getByLabelText('Repite la contraseña')).toHaveAccessibleDescription(
        /Las contraseñas no coinciden\./,
      );
      expect(api.confirms).toHaveLength(0);
    });
  });
});
