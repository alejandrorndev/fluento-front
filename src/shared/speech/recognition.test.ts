import {
  installSpeechRecognition,
  uninstallSpeechRecognition,
  type SpeechRecognitionMock,
} from '@/test/speech-mocks';
import {
  isRecognitionSupported,
  listen,
  mapRecognitionError,
  RECOGNITION_GRACE_MS,
  RECOGNITION_TIMEOUT_MS,
  recognitionErrorMessages,
  type RecognitionState,
} from './recognition';

afterEach(() => {
  uninstallSpeechRecognition();
  jest.useRealTimers();
});

/** Escucha y guarda cada estado que se avisa. */
function startListening(timeoutMs?: number) {
  const states: RecognitionState[] = [];
  const handle = listen({ lang: 'en-US', onState: (state) => states.push(state), timeoutMs });
  return { states, handle, last: () => states.at(-1) };
}

describe('detección de soporte', () => {
  it('sin SpeechRecognition no hay soporte y listen avisa unsupported', () => {
    expect(isRecognitionSupported()).toBe(false);
    const { states } = startListening();
    expect(states).toEqual([{ status: 'error', error: 'unsupported' }]);
  });

  it('acepta el constructor estándar y el prefijado de Chrome y Edge', () => {
    installSpeechRecognition();
    expect(isRecognitionSupported()).toBe(true);
    uninstallSpeechRecognition();
    const mock = installSpeechRecognition({ prefixed: true });
    expect(window.SpeechRecognition).toBeUndefined();
    expect(isRecognitionSupported()).toBe(true);
    startListening();
    expect(mock.last().started).toBe(true);
  });
});

describe('listen: máquina de estados', () => {
  let mock: SpeechRecognitionMock;
  beforeEach(() => {
    mock = installSpeechRecognition();
  });

  it('configura el reconocedor: idioma, parciales, 5 alternativas y una sola frase', () => {
    listen({ lang: 'en-GB', onState: () => {} });
    const recognition = mock.last();
    expect(recognition.lang).toBe('en-GB');
    expect(recognition.interimResults).toBe(true);
    expect(recognition.maxAlternatives).toBe(5);
    expect(recognition.continuous).toBe(false);
    expect(recognition.started).toBe(true);
  });

  it('listening → (parciales) → processing → result con las alternativas limpias', () => {
    const { states } = startListening();
    const recognition = mock.last();
    recognition.emitInterim('I would');
    recognition.emitInterim('I would like');
    recognition.emitSpeechEnd();
    recognition.say([' I would like a coffee ', 'I would like a copy', '', 'I would like a copy']);

    expect(states).toEqual([
      { status: 'listening', interim: '' },
      { status: 'listening', interim: 'I would' },
      { status: 'listening', interim: 'I would like' },
      { status: 'processing', interim: 'I would like' },
      {
        status: 'result',
        result: {
          transcript: 'I would like a coffee',
          alternatives: ['I would like a coffee', 'I would like a copy'],
        },
      },
    ]);
  });

  it('pasa a processing con el resultado final aunque no llegue speechend', () => {
    const { states } = startListening();
    mock.last().emitResult('hello');
    expect(states.at(-1)).toEqual({ status: 'processing', interim: 'hello' });
    mock.last().end();
    expect(states.at(-1)).toEqual({
      status: 'result',
      result: { transcript: 'hello', alternatives: ['hello'] },
    });
  });

  it('recorta cada alternativa a 200 caracteres y se queda con 5 como máximo', () => {
    const { last } = startListening();
    const long = 'a'.repeat(250);
    mock.last().say([long, 'b', 'c', 'd', 'e', 'f']);
    const state = last();
    expect(state?.status).toBe('result');
    if (state?.status !== 'result') return;
    expect(state.result.alternatives).toEqual(['a'.repeat(200), 'b', 'c', 'd', 'e']);
  });

  it('stop() pide parar: processing y luego el resultado del navegador', () => {
    mock = installSpeechRecognition({ autoEnd: false });
    const { states, handle } = startListening();
    handle.stop();
    expect(mock.last().stopped).toBe(true);
    expect(states.at(-1)).toEqual({ status: 'processing', interim: '' });
    mock.last().say('good morning');
    expect(states.at(-1)).toMatchObject({ status: 'result' });
  });

  it('si al parar solo había un parcial, el parcial es el resultado', () => {
    const { states, handle } = startListening();
    mock.last().emitInterim('see you');
    handle.stop();
    expect(states.at(-1)).toEqual({
      status: 'result',
      result: { transcript: 'see you', alternatives: ['see you'] },
    });
  });

  it('si termina sin oír nada, es no-speech', () => {
    const { last } = startListening();
    mock.last().end();
    expect(last()).toEqual({ status: 'error', error: 'no-speech' });
  });

  it('abort() cancela sin resultado, vuelve a idle e ignora eventos posteriores', () => {
    const { states, handle } = startListening();
    handle.abort();
    expect(mock.last().aborted).toBe(true);
    expect(states.at(-1)).toEqual({ status: 'idle' });
    const count = states.length;
    mock.last().say('late');
    handle.stop();
    expect(states).toHaveLength(count);
  });

  it('si start() lanza, es audio-capture', () => {
    installSpeechRecognition();
    const Original = window.SpeechRecognition!;
    window.SpeechRecognition = class extends Original {
      start() {
        throw new Error('InvalidStateError');
      }
    };
    const { last } = startListening();
    expect(last()).toEqual({ status: 'error', error: 'audio-capture' });
  });
});

describe('errores', () => {
  it.each([
    ['not-allowed', 'not-allowed'],
    ['service-not-allowed', 'not-allowed'],
    ['no-speech', 'no-speech'],
    ['audio-capture', 'audio-capture'],
    ['network', 'network'],
    ['language-not-supported', 'unsupported'],
    ['bad-grammar', 'network'],
  ] as const)('%s del navegador → %s', (browserCode, expected) => {
    expect(mapRecognitionError(browserCode)).toBe(expected);
    const mock = installSpeechRecognition();
    const { states } = startListening();
    mock.last().emitError(browserCode);
    expect(states.at(-1)).toEqual({ status: 'error', error: expected });
  });

  it('un aborted del navegador vuelve a idle sin mensaje', () => {
    const mock = installSpeechRecognition();
    const { last } = startListening();
    mock.last().emitError('aborted');
    expect(last()).toEqual({ status: 'idle' });
  });

  it('el error gana aunque haya llegado un parcial', () => {
    const mock = installSpeechRecognition();
    const { last } = startListening();
    mock.last().emitInterim('hel');
    mock.last().emitError('network');
    expect(last()).toEqual({ status: 'error', error: 'network' });
  });

  it('cada error tiene su mensaje en español', () => {
    expect(recognitionErrorMessages['not-allowed']).toContain('permiso para usar el micrófono');
    expect(recognitionErrorMessages['no-speech']).toContain('No te escuché');
    expect(recognitionErrorMessages['audio-capture']).toContain('micrófono');
    expect(recognitionErrorMessages.network).toContain('conexión');
    expect(recognitionErrorMessages.unsupported).toBe(
      'Tu navegador no reconoce voz. Usa Chrome o Edge.',
    );
  });
});

describe('tiempo máximo', () => {
  it('a los 8 s deja de escuchar y procesa lo oído', () => {
    jest.useFakeTimers();
    const mock = installSpeechRecognition({ autoEnd: false });
    const { states } = startListening();
    mock.last().emitInterim('this is a very long');

    jest.advanceTimersByTime(RECOGNITION_TIMEOUT_MS - 1);
    expect(mock.last().stopped).toBe(false);
    jest.advanceTimersByTime(1);
    expect(mock.last().stopped).toBe(true);
    expect(states.at(-1)).toEqual({ status: 'processing', interim: 'this is a very long' });

    mock.last().say('this is a very long sentence');
    expect(states.at(-1)).toMatchObject({
      status: 'result',
      result: { transcript: 'this is a very long sentence' },
    });
  });

  it('si el navegador no termina tras parar, se cierra con lo que haya', () => {
    jest.useFakeTimers();
    const mock = installSpeechRecognition({ autoEnd: false });
    const { states } = startListening();
    jest.advanceTimersByTime(RECOGNITION_TIMEOUT_MS);
    expect(states.at(-1)).toEqual({ status: 'processing', interim: '' });
    jest.advanceTimersByTime(RECOGNITION_GRACE_MS);
    expect(mock.last().aborted).toBe(true);
    expect(states.at(-1)).toEqual({ status: 'error', error: 'no-speech' });
  });

  it('el tiempo máximo se puede cambiar y no salta si ya terminó', () => {
    jest.useFakeTimers();
    const mock = installSpeechRecognition();
    const { states } = startListening(1000);
    mock.last().say('done');
    const count = states.length;
    jest.advanceTimersByTime(10_000);
    expect(states).toHaveLength(count);
    expect(mock.last().stopped).toBe(false);
  });
});
