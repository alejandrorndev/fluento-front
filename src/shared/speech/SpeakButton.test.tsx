import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  fakeVoice,
  installSpeechSynthesisMock,
  uninstallSpeechSynthesisMock,
  type SpeechSynthesisMock,
} from '@/test/speech-mocks';
import { SpeakButton } from './SpeakButton';

let tts: SpeechSynthesisMock;

beforeEach(() => {
  localStorage.clear();
  tts = installSpeechSynthesisMock();
});

afterEach(() => uninstallSpeechSynthesisMock());

describe('SpeakButton', () => {
  it('no se pinta si el navegador no tiene síntesis de voz', () => {
    uninstallSpeechSynthesisMock();
    render(<SpeakButton text="apple" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('no se pinta si no hay ninguna voz en inglés', () => {
    installSpeechSynthesisMock({ voices: [fakeVoice({ name: 'Jorge', lang: 'es-ES' })] });
    render(<SpeakButton text="apple" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('aparece cuando las voces terminan de cargar', () => {
    tts = installSpeechSynthesisMock({ asyncVoices: true });
    render(<SpeakButton text="apple" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    tts.setVoices();
    expect(screen.getByRole('button', { name: 'Escuchar: apple' })).toBeInTheDocument();
  });

  it('dice el texto, queda "sonando" y vuelve al terminar', async () => {
    const user = userEvent.setup();
    render(<SpeakButton text="apple" />);
    const button = screen.getByRole('button', { name: 'Escuchar: apple' });
    expect(button).toHaveAttribute('aria-pressed', 'false');

    await user.click(button);
    expect(tts.current?.text).toBe('apple');
    expect(button).toHaveAttribute('aria-pressed', 'true');

    tts.finish();
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('otro clic mientras suena lo detiene', async () => {
    const user = userEvent.setup();
    render(<SpeakButton text="apple" />);
    const button = screen.getByRole('button', { name: 'Escuchar: apple' });

    await user.click(button);
    await user.click(button);
    expect(tts.cancel).toHaveBeenCalled();
    expect(tts.current).toBeNull();
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(tts.speak).toHaveBeenCalledTimes(1);
  });

  it('al presionar otro 🔊 se corta el anterior', async () => {
    const user = userEvent.setup();
    render(
      <>
        <SpeakButton text="apple" />
        <SpeakButton text="banana" />
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Escuchar: apple' }));
    await user.click(screen.getByRole('button', { name: 'Escuchar: banana' }));

    expect(screen.getByRole('button', { name: 'Escuchar: apple' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('button', { name: 'Escuchar: banana' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(tts.current?.text).toBe('banana');
  });

  it('vuelve al estado normal si la síntesis falla', async () => {
    const user = userEvent.setup();
    render(<SpeakButton text="apple" />);
    const button = screen.getByRole('button', { name: 'Escuchar: apple' });
    await user.click(button);
    tts.fail();
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('la versión lenta 🐢 habla a 0.75 y acepta un nombre propio', async () => {
    const user = userEvent.setup();
    render(<SpeakButton text="secret" slow label="Escuchar otra vez, lento" />);
    await user.click(screen.getByRole('button', { name: 'Escuchar otra vez, lento' }));
    expect(tts.current?.rate).toBe(0.75);
    expect(screen.queryByText(/secret/)).not.toBeInTheDocument();
  });

  it('el clic no llega a los elementos de alrededor', async () => {
    const user = userEvent.setup();
    const onParentClick = jest.fn();
    render(
      <div onClick={onParentClick}>
        <SpeakButton text="apple" />
      </div>,
    );
    await user.click(screen.getByRole('button', { name: 'Escuchar: apple' }));
    expect(onParentClick).not.toHaveBeenCalled();
  });

  it('se calla al desmontarse', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<SpeakButton text="apple" />);
    await user.click(screen.getByRole('button', { name: 'Escuchar: apple' }));
    unmount();
    expect(tts.current).toBeNull();
  });
});
