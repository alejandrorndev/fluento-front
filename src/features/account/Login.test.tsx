import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { meQueryKey } from '@/features/auth/session';
import { createLoginApi } from '@/test/fixtures/account-login';
import type { SessionUserDto } from '@/features/auth/api-types';
import { guestMe, registeredMe } from '@/test/fixtures/auth';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { LoginPage } from './LoginPage';

const renderLogin = (me: SessionUserDto | null = null) =>
  renderWithProviders(null, {
    me,
    route: '/login',
    routes: [
      { path: '/login', element: <LoginPage /> },
      { path: '/', element: <p>Panel</p> },
    ],
  });

function setup(api: ReturnType<typeof createLoginApi>) {
  server.use(...api.handlers);
  return userEvent.setup();
}

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Correo'), '  Ana@Example.com ');
  await user.type(screen.getByLabelText('Contraseña'), 'secreta123');
  await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
}

describe('/login', () => {
  it('inicia sesión: envía el correo normalizado, guarda la sesión y va al panel', async () => {
    const api = createLoginApi({ kind: 'ok', user: registeredMe });
    const user = setup(api);
    const { queryClient } = renderLogin();

    expect(screen.getByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument();
    await fillAndSubmit(user);

    expect(await screen.findByText('Panel')).toBeInTheDocument();
    expect(api.requests).toEqual([{ email: 'ana@example.com', password: 'secreta123' }]);
    expect(queryClient.getQueryData(meQueryKey)).toEqual(registeredMe);
  });

  it('valida antes de enviar', async () => {
    const api = createLoginApi();
    const user = setup(api);
    renderLogin();

    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(screen.getByText('Escribe tu correo.')).toBeInTheDocument();
    expect(screen.getByText('Escribe tu contraseña.')).toBeInTheDocument();
    expect(screen.getByLabelText('Correo')).toHaveFocus();
    expect(api.requests).toHaveLength(0);
  });

  it('con credenciales incorrectas muestra el aviso y sigue en el login', async () => {
    const api = createLoginApi({ kind: 'invalid' });
    const user = setup(api);
    const { queryClient } = renderLogin();
    await waitFor(() => expect(queryClient.getQueryData(meQueryKey)).toBeNull());

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos');
    expect(screen.getByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument();
  });

  it('con demasiados intentos dice cuántos minutos esperar (Retry-After)', async () => {
    const api = createLoginApi({ kind: 'rate-limited', retryAfterSeconds: 540 });
    const user = setup(api);
    renderLogin();

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Demasiados intentos, espera 9 minutos.',
    );
  });

  it('sin Retry-After pide esperar unos minutos', async () => {
    const api = createLoginApi({ kind: 'rate-limited' });
    const user = setup(api);
    renderLogin();

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Demasiados intentos, espera unos minutos.',
    );
  });

  it('con un invitado en el navegador avisa antes de que perderá su progreso', async () => {
    const api = createLoginApi({ kind: 'ok', user: registeredMe });
    const user = setup(api);
    const { queryClient } = renderLogin(guestMe);
    await waitFor(() => expect(queryClient.getQueryData(meQueryKey)).toEqual(guestMe));

    await fillAndSubmit(user);
    let dialog = screen.getByRole('dialog', { name: '¿Entrar con otra cuenta?' });
    expect(dialog).toHaveTextContent(`Perderás el progreso de ${guestMe.name}.`);

    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.requests).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    dialog = screen.getByRole('dialog', { name: '¿Entrar con otra cuenta?' });
    await user.click(within(dialog).getByRole('button', { name: 'Entrar de todos modos' }));

    expect(await screen.findByText('Panel')).toBeInTheDocument();
    expect(api.requests).toHaveLength(1);
  });

  it('un registrado no ve el aviso', async () => {
    const api = createLoginApi();
    const user = setup(api);
    const { queryClient } = renderLogin(registeredMe);
    await waitFor(() => expect(queryClient.getQueryData(meQueryKey)).toEqual(registeredMe));

    await fillAndSubmit(user);

    expect(await screen.findByText('Panel')).toBeInTheDocument();
  });
});
