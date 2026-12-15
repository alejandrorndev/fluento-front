import {
  FAKE_VOICES,
  fakeVoice,
  installSpeechSynthesisMock,
  uninstallSpeechSynthesisMock,
  type SpeechSynthesisMock,
} from '@/test/speech-mocks';
import { writeSpeechPreferences } from './preferences';
import {
  cancelSpeech,
  getVoicesSnapshot,
  isSpeechSynthesisSupported,
  pickVoice,
  speak,
  subscribeVoices,
  voicesForAccent,
  VOICES_TIMEOUT_MS,
} from './synthesis';

const ARIA = 'Microsoft Aria Online (Natural) - English (United States)';
const SONIA = 'Microsoft Sonia Online (Natural) - English (United Kingdom)';

let tts: SpeechSynthesisMock;

beforeEach(() => {
  localStorage.clear();
  tts = installSpeechSynthesisMock();
});

afterEach(() => uninstallSpeechSynthesisMock());

describe('elección de voz', () => {
  it('prefiere las voces Natural/Online del acento', () => {
    expect(voicesForAccent(FAKE_VOICES, 'en-US').map((voice) => voice.name)).toEqual([
      ARIA,
      'Google US English',
    ]);
    expect(pickVoice(FAKE_VOICES, 'en-GB')?.name).toBe(SONIA);
  });

  it('respeta la voz elegida si es del acento', () => {
    expect(pickVoice(FAKE_VOICES, 'en-GB', 'Google UK English Female')?.name).toBe(
      'Google UK English Female',
    );
    // Una voz de otro acento no vale: se usa la preferida del acento pedido.
    expect(pickVoice(FAKE_VOICES, 'en-US', 'Google UK English Female')?.name).toBe(ARIA);
  });

  it('acepta lang con guion bajo y cae a cualquier voz inglesa si no hay del acento', () => {
    const voices = [
      fakeVoice({ name: 'Karen', lang: 'en_AU' }),
      fakeVoice({ name: 'Tom', lang: 'en_US' }),
    ];
    expect(pickVoice(voices, 'en-US')?.name).toBe('Tom');
    expect(pickVoice(voices, 'en-GB')?.name).toBe('Karen');
    expect(pickVoice([fakeVoice({ name: 'Jorge', lang: 'es-ES' })], 'en-US')).toBeNull();
  });
});

describe('speak', () => {
  it('habla en inglés con el acento, la voz y la velocidad de las preferencias', () => {
    writeSpeechPreferences({ accent: 'en-GB', rate: 0.75 });
    void speak('Good morning');

    const utterance = tts.current!;
    expect(utterance.text).toBe('Good morning');
    expect(utterance.lang).toBe('en-GB');
    expect(utterance.rate).toBe(0.75);
    expect(utterance.voice?.name).toBe(SONIA);
  });

  it('la velocidad pedida gana a la preferencia', () => {
    void speak('slowly', { rate: 0.75 });
    expect(tts.current?.rate).toBe(0.75);
    expect(tts.current?.lang).toBe('en-US');
  });

  it('se resuelve al terminar o al fallar', async () => {
    const ended = speak('one');
    tts.finish();
    await expect(ended).resolves.toBe('ended');

    const failed = speak('two');
    tts.fail();
    await expect(failed).resolves.toBe('error');
  });

  it('cancela lo anterior al hablar otra vez y con cancelSpeech', async () => {
    const first = speak('first');
    const second = speak('second');
    await expect(first).resolves.toBe('canceled');
    expect(tts.cancel).toHaveBeenCalled();
    expect(tts.current?.text).toBe('second');

    cancelSpeech();
    await expect(second).resolves.toBe('canceled');
    expect(tts.current).toBeNull();
  });

  it('sin síntesis no falla: resuelve "error"', async () => {
    uninstallSpeechSynthesisMock();
    expect(isSpeechSynthesisSupported()).toBe(false);
    await expect(speak('hello')).resolves.toBe('error');
  });
});

describe('carga de voces', () => {
  it('sin síntesis el estado es "unsupported"', () => {
    uninstallSpeechSynthesisMock();
    expect(getVoicesSnapshot().status).toBe('unsupported');
  });

  it('con voces al instante queda listo con solo las inglesas', () => {
    const state = getVoicesSnapshot();
    expect(state.status).toBe('ready');
    expect(state.voices).toHaveLength(4);
  });

  it('espera voiceschanged cuando las voces llegan después', () => {
    tts = installSpeechSynthesisMock({ asyncVoices: true });
    const listener = jest.fn();
    const unsubscribe = subscribeVoices(listener);
    expect(getVoicesSnapshot().status).toBe('loading');

    tts.setVoices();
    expect(listener).toHaveBeenCalled();
    expect(getVoicesSnapshot()).toMatchObject({ status: 'ready' });
    expect(getVoicesSnapshot().voices).toHaveLength(4);
    unsubscribe();
  });

  it('si no llegan voces a tiempo, queda listo sin voces', () => {
    jest.useFakeTimers();
    try {
      installSpeechSynthesisMock({ asyncVoices: true });
      expect(getVoicesSnapshot().status).toBe('loading');
      jest.advanceTimersByTime(VOICES_TIMEOUT_MS);
      expect(getVoicesSnapshot()).toEqual({ status: 'ready', voices: [] });
    } finally {
      jest.useRealTimers();
    }
  });
});
