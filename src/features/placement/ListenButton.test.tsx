import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  installSpeechSynthesisMock,
  uninstallSpeechSynthesisMock,
  type SpeechSynthesisMock,
} from '@/test/speech-mocks';
import { ListenButton } from './ListenButton';

jest.mock('@/shared/sound', () => ({
  useSound: () => () => {},
  playSound: () => {},
  suppressSounds: () => () => {},
}));

const AUDIO = 'The meeting starts at nine.';

let speech: SpeechSynthesisMock;
beforeEach(() => {
  jest.useFakeTimers();
  speech = installSpeechSynthesisMock();
});
afterEach(() => {
  uninstallSpeechSynthesisMock();
  jest.useRealTimers();
});

function setup() {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  render(<ListenButton audioText={AUDIO} />);
  return { user };
}

describe('ListenButton', () => {
  it('si la voz no avisa del final, se libera sola pasado el tiempo de seguridad', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Escuchar' }));
    expect(screen.getByRole('button', { name: 'Reproduciendo…' })).toBeDisabled();

    // Sin 'end' ni 'error' (fallo de Chrome): a los 8 s se cancela.
    act(() => {
      jest.advanceTimersByTime(7999);
    });
    expect(screen.getByRole('button', { name: 'Reproduciendo…' })).toBeDisabled();
    await act(() => jest.advanceTimersByTimeAsync(1));

    expect(speech.cancel).toHaveBeenCalled();
    // Empezó a sonar: cuenta como escuchada.
    expect(screen.getByRole('button', { name: 'Escuchar otra vez' })).toBeEnabled();
    expect(screen.getByText('Puedes escucharlo 1 vez más.')).toBeInTheDocument();
  });

  it('si ni siquiera empezó a sonar, el corte por tiempo no gasta una escucha', async () => {
    speech.speak.mockImplementation(() => {});
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Escuchar' }));
    expect(screen.getByRole('button', { name: 'Reproduciendo…' })).toBeDisabled();

    await act(() => jest.advanceTimersByTimeAsync(8000));

    expect(screen.getByRole('button', { name: 'Escuchar' })).toBeEnabled();
    expect(screen.getByText(/No se pudo reproducir el audio/)).toBeInTheDocument();
    expect(screen.getByText(/Puedes escucharlo 2 veces\./)).toBeInTheDocument();
  });

  it('un error de la voz no gasta una escucha', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Escuchar' }));
    speech.fail();
    await act(async () => {});
    expect(screen.getByRole('button', { name: 'Escuchar' })).toBeEnabled();
    expect(screen.getByText(/Puedes escucharlo 2 veces\./)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Escuchar' }));
    speech.finish();
    await act(async () => {});
    expect(screen.getByText('Puedes escucharlo 1 vez más.')).toBeInTheDocument();
  });
});
