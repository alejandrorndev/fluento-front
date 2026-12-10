import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorState } from './ErrorState';

describe('ErrorState', () => {
  it('muestra el mensaje y llama a onRetry al pulsar "Reintentar"', async () => {
    const onRetry = jest.fn();
    const user = userEvent.setup();
    render(<ErrorState message="No se pudo conectar con el servidor." onRetry={onRetry} />);

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo conectar con el servidor.');

    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
