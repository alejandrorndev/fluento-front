import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test/render';
import { RecoveryCode } from './RecoveryCode';
import { RECOVERY_CODE_WARNING } from './recovery-code';
import { RecoveryCodeScreen } from './RecoveryCodeScreen';

const CODE = 'luna-tigre-sol-4721';

describe('RecoveryCode', () => {
  it('copia el código y cambia a "Copiado ✓"', async () => {
    const user = userEvent.setup();
    render(<RecoveryCode code={CODE} />);
    const writeText = jest.spyOn(navigator.clipboard, 'writeText');

    await user.click(screen.getByRole('button', { name: 'Copiar' }));

    expect(writeText).toHaveBeenCalledWith(CODE);
    expect(screen.getByRole('button', { name: 'Copiado ✓' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Código copiado');
  });

  it('si el portapapeles falla, deja el código seleccionado', async () => {
    const user = userEvent.setup();
    render(<RecoveryCode code={CODE} />);
    jest.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denegado'));

    await user.click(screen.getByRole('button', { name: 'Copiar' }));

    expect(window.getSelection()?.toString()).toBe(CODE);
    expect(screen.getByRole('alert')).toHaveTextContent('el código quedó seleccionado');
    expect(screen.getByRole('button', { name: 'Copiar' })).toBeInTheDocument();
  });

  it('muestra el aviso de guardarlo, ligado al código', () => {
    render(<RecoveryCode code={CODE} />);
    const code = screen.getByText(CODE);
    expect(code).toHaveAccessibleDescription(RECOVERY_CODE_WARNING);
  });
});

describe('RecoveryCodeScreen', () => {
  it('en pantalla completa muestra el título, el saludo y "Listo" llama a onDone', async () => {
    const user = userEvent.setup();
    const onDone = jest.fn();
    renderWithProviders(<RecoveryCodeScreen code={CODE} name="Ana" onDone={onDone} />);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tu código de recuperación' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/¡Hola, Ana!/)).toBeInTheDocument();
    expect(screen.getByText(CODE)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Listo, guardé mi código' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('en variante dialog no pinta el marco ni el título', () => {
    render(<RecoveryCodeScreen code={CODE} onDone={() => {}} variant="dialog" />);

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByText(CODE)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Listo, guardé mi código' })).toBeInTheDocument();
  });
});
