import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { meQueryKey } from '@/features/auth/session';
import { createRegisterApi } from '@/test/fixtures/account-login';
import type { SessionUserDto } from '@/features/auth/api-types';
import { guestMe, registeredMe } from '@/test/fixtures/auth';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { CreateAccountButton } from './CreateAccountButton';
import { CreateAccountPage } from './CreateAccountPage';

const renderPage = (initial: 'button' | 'page' = 'page', me: SessionUserDto = guestMe) =>
  renderWithProviders(null, {
    me,
    route: initial === 'page' ? '/account/create' : '/profile',
    routes: [
      { path: '/account/create', element: <CreateAccountPage /> },
      {
        path: '/profile',
        element: (
          <>
            <p>Perfil</p>
            <CreateAccountButton />
          </>
        ),
      },
      { path: '/', element: <p>Panel</p> },
    ],
  });

type User = ReturnType<typeof userEvent.setup>;

async function fill(user: User, email: string, password: string, confirm = password) {
  if (email) await user.type(screen.getByLabelText('Correo'), email);
  if (password) await user.type(screen.getByLabelText('Contraseña'), password);
  if (confirm) await user.type(screen.getByLabelText('Repite la contraseña'), confirm);
}

const submit = (user: User) => user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

describe('crear cuenta', () => {
  it('crea la cuenta desde el botón: aviso del logro 🔐, `me` registrado y vuelta al origen', async () => {
    const api = createRegisterApi({ kind: 'ok', base: guestMe });
    server.use(...api.handlers);
    const user = userEvent.setup();
    const { queryClient } = renderPage('button');

    await user.click(screen.getByRole('link', { name: 'Crear cuenta' }));
    expect(await screen.findByRole('heading', { name: 'Crea tu cuenta' })).toBeInTheDocument();
    expect(await screen.findByText(new RegExp(`progreso de ${guestMe.name}`))).toBeInTheDocument();

    await fill(user, ' Ana@Example.com', 'Clave-Segura-1');
    await submit(user);

    expect(await screen.findByText('Perfil')).toBeInTheDocument();
    expect(api.requests).toEqual([{ email: 'ana@example.com', password: 'Clave-Segura-1' }]);
    const toast = within(screen.getByRole('region', { name: 'Avisos' })).getByRole('status');
    expect(toast).toHaveTextContent('¡Logro desbloqueado!');
    expect(toast).toHaveTextContent('Cuenta creada');
    expect(queryClient.getQueryData(meQueryKey)).toMatchObject({
      kind: 'registered',
      email: 'ana@example.com',
      hasRecoveryCode: false,
    });
  });

  it('si el correo ya tiene cuenta lo marca en el campo', async () => {
    const api = createRegisterApi({ kind: 'email-taken' });
    server.use(...api.handlers);
    const user = userEvent.setup();
    renderPage();
    await screen.findByLabelText('Correo');

    await fill(user, 'ana@example.com', 'Clave-Segura-1');
    await submit(user);

    expect(await screen.findByText('Ese correo ya tiene una cuenta.')).toBeInTheDocument();
    const email = screen.getByLabelText('Correo');
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveFocus();

    await user.type(email, 'x');
    expect(screen.queryByText('Ese correo ya tiene una cuenta.')).not.toBeInTheDocument();
  });

  it('valida correo, largo y confirmación sin llamar a la API', async () => {
    const api = createRegisterApi({ kind: 'ok', base: guestMe });
    server.use(...api.handlers);
    const user = userEvent.setup();
    renderPage();
    await screen.findByLabelText('Correo');

    await submit(user);
    expect(screen.getByText('Escribe tu correo.')).toBeInTheDocument();
    expect(screen.getByText('La contraseña debe tener al menos 8 caracteres.')).toBeInTheDocument();
    expect(screen.getByText('Repite la contraseña.')).toBeInTheDocument();
    expect(screen.getByLabelText('Correo')).toHaveFocus();

    await fill(user, 'ana@', 'corta', 'otra');
    expect(screen.getByText(/Escribe un correo válido/)).toBeInTheDocument();
    expect(screen.getByText('Las contraseñas no coinciden.')).toBeInTheDocument();
    expect(api.requests).toHaveLength(0);
  });

  it('muestra un indicador de fuerza simple', async () => {
    const user = userEvent.setup();
    renderPage();
    const password = await screen.findByLabelText('Contraseña');

    await user.type(password, 'abc');
    expect(screen.getByText(/Muy corta/)).toBeInTheDocument();
    await user.type(password, 'defgh');
    expect(screen.getByText('Débil')).toBeInTheDocument();
    await user.type(password, '12');
    expect(screen.getByText('Aceptable')).toBeInTheDocument();
    await user.type(password, 'X!');
    expect(screen.getByText('Fuerte')).toBeInTheDocument();
  });

  it('un registrado ve que ya tiene cuenta', async () => {
    renderPage('page', registeredMe);

    expect(await screen.findByText(/Ya tienes una cuenta/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Correo')).not.toBeInTheDocument();
  });

  it('cancelar vuelve al panel', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.getByText('Panel')).toBeInTheDocument());
  });
});
