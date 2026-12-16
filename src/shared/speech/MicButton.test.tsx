import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  installSpeechRecognition,
  uninstallSpeechRecognition,
  type SpeechRecognitionMock,
} from '@/test/speech-mocks';
import { MicButton, PRIVACY_NOTICE_KEY, PRIVACY_NOTICE_TEXT } from './MicButton';
import { writeSpeechPreferences } from './preferences';
import { useSpeechRecognition } from './useSpeechRecognition';

/** Supresión de sonidos: cuántas peticiones siguen activas y cuántas se hicieron. */
const mockSound = { active: 0, requested: 0 };
jest.mock('@/shared/sound', () => ({
  useSound: () => () => {},
  playSound: () => {},
  suppressSounds: () => {
    mockSound.active += 1;
    mockSound.requested += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      mockSound.active -= 1;
    };
  },
}));

let mock: SpeechRecognitionMock;

beforeEach(() => {
  window.localStorage.clear();
  mockSound.active = 0;
  mockSound.requested = 0;
  mock = installSpeechRecognition();
});
afterEach(() => uninstallSpeechRecognition());

const seenNotice = () => window.localStorage.setItem(PRIVACY_NOTICE_KEY, 'seen');

describe('useSpeechRecognition', () => {
  it('informa soporte y toma el acento de los ajustes de voz', () => {
    writeSpeechPreferences({ accent: 'en-GB' });
    const { result } = renderHook(() => useSpeechRecognition());
    expect(result.current.supported).toBe(true);
    expect(result.current.state).toEqual({ status: 'idle' });
    act(() => result.current.start());
    expect(mock.last().lang).toBe('en-GB');
    expect(result.current.state).toEqual({ status: 'listening', interim: '' });
  });

  it('un lang explícito gana a los ajustes', () => {
    writeSpeechPreferences({ accent: 'en-GB' });
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-US' }));
    act(() => result.current.start());
    expect(mock.last().lang).toBe('en-US');
  });

  it('start, resultado, reset; empezar de nuevo cancela la escucha anterior', () => {
    const { result } = renderHook(() => useSpeechRecognition());
    act(() => result.current.start());
    mock.last().say('hello');
    expect(result.current.state).toEqual({
      status: 'result',
      result: { transcript: 'hello', alternatives: ['hello'] },
    });
    act(() => result.current.reset());
    expect(result.current.state).toEqual({ status: 'idle' });

    act(() => result.current.start());
    const first = mock.last();
    act(() => result.current.start());
    expect(first.aborted).toBe(true);
    expect(mock.instances).toHaveLength(3);
    expect(result.current.state).toEqual({ status: 'listening', interim: '' });
    // Lo que llegue de la escucha cancelada se ignora.
    first.say('old');
    expect(result.current.state).toEqual({ status: 'listening', interim: '' });
  });

  it('stop procesa y al desmontar se cancela la escucha', () => {
    const { result, unmount } = renderHook(() => useSpeechRecognition());
    act(() => result.current.start());
    mock.last().emitInterim('thanks');
    act(() => result.current.stop());
    expect(result.current.state).toMatchObject({ status: 'result' });

    act(() => result.current.start());
    unmount();
    expect(mock.last().aborted).toBe(true);
  });

  it('sin soporte: supported false y start da el error unsupported', () => {
    uninstallSpeechRecognition();
    const { result } = renderHook(() => useSpeechRecognition());
    expect(result.current.supported).toBe(false);
    act(() => result.current.start());
    expect(result.current.state).toEqual({ status: 'error', error: 'unsupported' });
  });
});

describe('MicButton', () => {
  it('reposo → escuchando (con pulso y texto parcial) → resultado', async () => {
    seenNotice();
    const onResult = jest.fn();
    const onStateChange = jest.fn();
    const user = userEvent.setup();
    render(<MicButton label="Dilo" onResult={onResult} onStateChange={onStateChange} />);

    const button = screen.getByRole('button', { name: 'Dilo' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByTestId('mic-pulse')).not.toBeInTheDocument();
    await user.click(button);

    expect(screen.getByRole('button', { name: 'Detener' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Escuchando…');
    expect(screen.getByTestId('mic-pulse')).toHaveClass('motion-safe:animate-ping');

    mock.last().emitInterim('good mor');
    expect(screen.getByRole('status')).toHaveTextContent('good mor');

    mock.last().emitSpeechEnd();
    expect(screen.getByRole('button', { name: 'Procesando…' })).toBeDisabled();

    mock.last().say(['good morning', 'good mourning']);
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith({
      transcript: 'good morning',
      alternatives: ['good morning', 'good mourning'],
    });
    expect(onStateChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'result' }));
    expect(screen.getByRole('button', { name: 'Dilo' })).toBeEnabled();
  });

  it('silencia los sonidos del juego mientras escucha y procesa; los libera al terminar', async () => {
    seenNotice();
    const user = userEvent.setup();
    render(<MicButton onResult={() => {}} />);
    expect(mockSound.active).toBe(0);

    await user.click(screen.getByRole('button', { name: 'Hablar' }));
    expect(mockSound.active).toBe(1);
    mock.last().emitSpeechEnd();
    // Sigue pedida (una sola vez) mientras procesa.
    expect(mockSound.active).toBe(1);
    expect(mockSound.requested).toBe(1);
    mock.last().say('hello');
    expect(mockSound.active).toBe(0);

    // Con error también se libera.
    await user.click(screen.getByRole('button', { name: 'Hablar' }));
    expect(mockSound.active).toBe(1);
    mock.last().emitError('no-speech');
    expect(mockSound.active).toBe(0);
  });

  it('al desmontarse mientras escucha libera la supresión', async () => {
    seenNotice();
    const user = userEvent.setup();
    const { unmount } = render(<MicButton onResult={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Hablar' }));
    expect(mockSound.active).toBe(1);
    unmount();
    expect(mockSound.active).toBe(0);
    expect(mock.last().aborted).toBe(true);
  });

  it('pulsar mientras escucha detiene y procesa lo oído', async () => {
    seenNotice();
    const onResult = jest.fn();
    const user = userEvent.setup();
    render(<MicButton onResult={onResult} />);
    await user.click(screen.getByRole('button', { name: 'Hablar' }));
    mock.last().emitInterim('thank you');
    await user.click(screen.getByRole('button', { name: 'Detener' }));
    expect(mock.last().stopped).toBe(true);
    expect(onResult).toHaveBeenCalledWith({ transcript: 'thank you', alternatives: ['thank you'] });
  });

  it.each([
    ['not-allowed', /permiso para usar el micrófono/],
    ['no-speech', /No te escuché/],
    ['audio-capture', /No encontré ningún micrófono/],
    ['network', /problema de conexión/],
    ['language-not-supported', /Tu navegador no reconoce voz/],
  ])('error %s: mensaje en español y se puede reintentar', async (code, message) => {
    seenNotice();
    const onResult = jest.fn();
    const user = userEvent.setup();
    render(<MicButton onResult={onResult} />);
    await user.click(screen.getByRole('button', { name: 'Hablar' }));
    mock.last().emitError(code);

    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(onResult).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Hablar' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(mock.instances).toHaveLength(2);
  });

  it('el aviso de privacidad sale una sola vez, antes de la primera escucha', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<MicButton onResult={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Hablar' }));

    expect(screen.getByText(PRIVACY_NOTICE_TEXT)).toBeVisible();
    expect(mock.instances).toHaveLength(0);
    const ok = screen.getByRole('button', { name: 'Entendido' });
    expect(ok).toHaveFocus();
    await user.click(ok);

    expect(window.localStorage.getItem(PRIVACY_NOTICE_KEY)).toBe('seen');
    expect(screen.queryByText(PRIVACY_NOTICE_TEXT)).not.toBeInTheDocument();
    expect(mock.last().started).toBe(true);
    unmount();

    render(<MicButton onResult={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Hablar' }));
    expect(screen.queryByText(PRIVACY_NOTICE_TEXT)).not.toBeInTheDocument();
    expect(mock.instances).toHaveLength(2);
  });

  it('"Ahora no" cierra el aviso sin escuchar y volverá a salir', async () => {
    const user = userEvent.setup();
    render(<MicButton onResult={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Hablar' }));
    await user.click(screen.getByRole('button', { name: 'Ahora no' }));
    expect(mock.instances).toHaveLength(0);
    expect(window.localStorage.getItem(PRIVACY_NOTICE_KEY)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Hablar' }));
    expect(screen.getByText(PRIVACY_NOTICE_TEXT)).toBeVisible();
  });

  it('deshabilitado no escucha', () => {
    seenNotice();
    render(<MicButton onResult={() => {}} disabled />);
    expect(screen.getByRole('button', { name: 'Hablar' })).toBeDisabled();
  });

  it('sin soporte muestra el aviso, u oculta todo con hideWhenUnsupported', () => {
    uninstallSpeechRecognition();
    const { container, unmount } = render(<MicButton onResult={() => {}} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(
      'Tu navegador no reconoce voz. Usa Chrome o Edge.',
    );
    unmount();
    const hidden = render(<MicButton onResult={() => {}} hideWhenUnsupported />);
    expect(hidden.container).toBeEmptyDOMElement();
    expect(container).toBeEmptyDOMElement();
  });
});
