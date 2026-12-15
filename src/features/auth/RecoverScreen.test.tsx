import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createAuthApi, guestMe } from '@/test/fixtures/auth';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { RecoverScreen } from './RecoverScreen';
import { meQueryKey } from './session';

function setup({ onSuccess = jest.fn(), onBack = jest.fn() } = {}) {
  const user = userEvent.setup();
  const utils = renderWithProviders(<RecoverScreen onBack={onBack} onSuccess={onSuccess} />);
  const input = screen.getByRole('textbox', { name: 'Código de recuperación' });
  const submit = () => user.click(screen.getByRole('button', { name: 'Entrar' }));
  return { user, input, submit, onSuccess, onBack, ...utils };
}

describe('RecoverScreen', () => {
  it('normaliza el código, abre la sesión y llama a onSuccess', async () => {
    const api = createAuthApi({ validCodes: { 'luna-tigre-sol-4721': guestMe } });
    server.use(...api.handlers);
    const { user, input, submit, onSuccess, queryClient } = setup();

    await user.type(input, '  Luna Tigre_Sol 47 21 ');
    await submit();

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeEnabled();
    expect(onSuccess).toHaveBeenCalledWith(guestMe);
    expect(api.requests).toEqual([
      { method: 'POST', path: '/auth/recover', body: { code: 'luna-tigre-sol-4721' } },
    ]);
    expect(queryClient.getQueryData(meQueryKey)).toEqual(guestMe);
  });

  it('con un código inválido muestra "Ese código no es válido"', async () => {
    server.use(...createAuthApi().handlers);
    const { user, input, submit, onSuccess } = setup();

    await user.type(input, 'sol-perro-mar-1234');
    await submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(/^Ese código no es válido$/);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(/Ese código no es válido/);
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('con 429 pide esperar los minutos de la ventana', async () => {
    server.use(
      http.post(apiUrl('/auth/recover'), () =>
        HttpResponse.json(
          { statusCode: 429, code: 'TOO_MANY_ATTEMPTS', message: 'Demasiados intentos.' },
          { status: 429, headers: { 'Retry-After': '900' } },
        ),
      ),
    );
    const { user, input, submit } = setup();

    await user.type(input, 'luna-tigre-sol-4721');
    await submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Demasiados intentos, espera 15 minutos',
    );
  });

  it('sin código no llama a la API', async () => {
    const api = createAuthApi();
    server.use(...api.handlers);
    const { user, input, submit } = setup();

    await user.type(input, '   ');
    await submit();

    expect(screen.getByRole('alert')).toHaveTextContent('Escribe tu código.');
    expect(api.requests).toHaveLength(0);
  });

  it('"Volver" llama a onBack', async () => {
    const { user, onBack } = setup();
    await user.click(screen.getByRole('button', { name: /Volver/ }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
