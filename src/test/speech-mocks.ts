/**
 * Simulaciones de la Web Speech API para las pruebas (jsdom no la implementa).
 *
 * Dos secciones independientes: síntesis (TTS) y reconocimiento (STT). Cada una la mantiene
 * un agente distinto: edita solo la tuya y vuelve a leer el archivo antes de cada cambio.
 */
import { act } from '@testing-library/react';
import { resetSpeechSynthesisState } from '@/shared/speech/synthesis';

// ===== Síntesis (TTS) =====

export type FakeVoiceInit = {
  name: string;
  lang: string;
  voiceURI?: string;
  localService?: boolean;
  default?: boolean;
};

export function fakeVoice(init: FakeVoiceInit): SpeechSynthesisVoice {
  return {
    name: init.name,
    lang: init.lang,
    voiceURI: init.voiceURI ?? init.name,
    localService: init.localService ?? false,
    default: init.default ?? false,
  };
}

/** Voces típicas de Edge y Chrome: dos por acento (una "Natural/Online") y una en español. */
export const FAKE_VOICES: SpeechSynthesisVoice[] = [
  fakeVoice({ name: 'Google US English', lang: 'en-US' }),
  fakeVoice({ name: 'Microsoft Aria Online (Natural) - English (United States)', lang: 'en-US' }),
  fakeVoice({ name: 'Google UK English Female', lang: 'en-GB' }),
  fakeVoice({
    name: 'Microsoft Sonia Online (Natural) - English (United Kingdom)',
    lang: 'en-GB',
  }),
  fakeVoice({ name: 'Google español', lang: 'es-ES', default: true }),
];

type UtteranceEventType = 'start' | 'end' | 'error';

/** `SpeechSynthesisUtterance` mínimo: guarda lo que se le pide y emite sus eventos. */
class FakeSpeechSynthesisUtterance extends EventTarget {
  text: string;
  lang = '';
  rate = 1;
  pitch = 1;
  volume = 1;
  voice: SpeechSynthesisVoice | null = null;
  onstart: ((event: Event) => void) | null = null;
  onend: ((event: Event) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onpause = null;
  onresume = null;
  onmark = null;
  onboundary = null;

  constructor(text = '') {
    super();
    this.text = text;
  }

  emit(type: UtteranceEventType, error?: string) {
    const event = Object.assign(new Event(type), { utterance: this, error });
    this[`on${type}`]?.(event);
    this.dispatchEvent(event);
  }
}

export type SpeechSynthesisMock = {
  speak: jest.Mock;
  cancel: jest.Mock;
  /** Todo lo que se pidió decir, en orden. */
  utterances: SpeechSynthesisUtterance[];
  /** Lo que está sonando ahora (null si nada). */
  readonly current: SpeechSynthesisUtterance | null;
  /** Termina lo que suena (evento 'end'). */
  finish(): void;
  /** Falla lo que suena (evento 'error', por defecto 'synthesis-failed'). */
  fail(error?: string): void;
  /** Cambia las voces (por defecto, las de `installSpeechSynthesisMock`) y dispara 'voiceschanged'. */
  setVoices(voices?: SpeechSynthesisVoice[]): void;
};

/**
 * Instala `window.speechSynthesis` y `window.SpeechSynthesisUtterance` falsos y reinicia el
 * store de voces. `speak` dispara 'start' al momento; 'end' solo con `finish()`. `cancel`
 * dispara 'error' ('interrupted') en lo que suena y ('canceled') en lo que estaba en cola.
 * Con `asyncVoices`, `getVoices()` devuelve [] hasta `setVoices()` (como Chrome al arrancar).
 */
export function installSpeechSynthesisMock(
  options: { voices?: SpeechSynthesisVoice[]; asyncVoices?: boolean } = {},
): SpeechSynthesisMock {
  let voices = options.asyncVoices ? [] : (options.voices ?? FAKE_VOICES);
  const pendingVoices = options.voices ?? FAKE_VOICES;
  const events = new EventTarget();
  const queue: FakeSpeechSynthesisUtterance[] = [];
  const utterances: SpeechSynthesisUtterance[] = [];

  const startNext = () => {
    queue[0]?.emit('start');
  };

  const speakMock = jest.fn((utterance: FakeSpeechSynthesisUtterance) => {
    utterances.push(utterance);
    queue.push(utterance);
    if (queue.length === 1) startNext();
  });

  const cancelMock = jest.fn(() => {
    const [speaking, ...queued] = queue.splice(0);
    speaking?.emit('error', 'interrupted');
    queued.forEach((utterance) => utterance.emit('error', 'canceled'));
  });

  const synth = {
    getVoices: () => voices,
    speak: speakMock,
    cancel: cancelMock,
    pause: jest.fn(),
    resume: jest.fn(),
    get speaking() {
      return queue.length > 0;
    },
    get pending() {
      return queue.length > 1;
    },
    paused: false,
    onvoiceschanged: null,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
  };

  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    writable: true,
    value: synth,
  });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    configurable: true,
    writable: true,
    value: FakeSpeechSynthesisUtterance,
  });
  act(() => resetSpeechSynthesisState());

  const endCurrent = (type: 'end' | 'error', error?: string) => {
    const utterance = queue.shift();
    act(() => {
      utterance?.emit(type, error);
    });
    startNext();
  };

  return {
    speak: speakMock,
    cancel: cancelMock,
    utterances,
    get current() {
      return (queue[0] as unknown as SpeechSynthesisUtterance | undefined) ?? null;
    },
    finish: () => endCurrent('end'),
    fail: (error = 'synthesis-failed') => endCurrent('error', error),
    setVoices: (next = pendingVoices) => {
      voices = next;
      act(() => {
        events.dispatchEvent(new Event('voiceschanged'));
      });
    },
  };
}

/** Quita la síntesis (como un navegador sin soporte) y reinicia el store de voces. */
export function uninstallSpeechSynthesisMock(): void {
  const target = window as unknown as Record<string, unknown>;
  delete target.speechSynthesis;
  delete target.SpeechSynthesisUtterance;
  act(() => resetSpeechSynthesisState());
}

// ===== Fin de Síntesis (TTS) =====

// ===== Reconocimiento (STT) =====

type FakeAlternative = { transcript: string; confidence: number };
type FakeResult = FakeAlternative[] & { isFinal: boolean; item(index: number): FakeAlternative };

function fakeResult(texts: string[], isFinal: boolean): FakeResult {
  const alternatives = texts.map((transcript, index) => ({
    transcript,
    confidence: 0.9 - index * 0.1,
  }));
  return Object.assign(alternatives, {
    isFinal,
    item: (index: number) => alternatives[index],
  });
}

/**
 * `SpeechRecognition` falso que se maneja desde la prueba. Usa solo los manejadores `on*`, como
 * `@/shared/speech/recognition`. Cada emisión va envuelta en `act()`.
 */
export class FakeSpeechRecognition extends EventTarget {
  lang = '';
  continuous = true;
  interimResults = false;
  maxAlternatives = 1;
  onstart: ((event: Event) => void) | null = null;
  onresult: ((event: Event) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onspeechend: ((event: Event) => void) | null = null;
  onend: ((event: Event) => void) | null = null;

  started = false;
  stopped = false;
  aborted = false;
  ended = false;
  /** `stop()` y `abort()` terminan al instante (como si el navegador respondiera enseguida). */
  autoEnd = true;
  /** Si se define, `start()` lanza este error (p. ej. InvalidStateError). */
  startError: Error | null = null;

  constructor() {
    super();
    fakeRecognitionInstances.push(this);
  }

  start() {
    if (this.startError) throw this.startError;
    this.started = true;
    this.fire('start');
  }

  stop() {
    this.stopped = true;
    if (this.autoEnd) this.end();
  }

  abort() {
    this.aborted = true;
    if (this.autoEnd && !this.ended) {
      this.fire('error', { error: 'aborted', message: '' });
      this.end();
    }
  }

  /** Resultado parcial (aún no definitivo). */
  emitInterim(text: string) {
    this.fire('result', { resultIndex: 0, results: [fakeResult([text], false)] });
  }

  /** Resultado definitivo con sus alternativas, sin terminar. */
  emitResult(alternatives: string | string[]) {
    const texts = typeof alternatives === 'string' ? [alternatives] : alternatives;
    this.fire('result', { resultIndex: 0, results: [fakeResult(texts, true)] });
  }

  /** Resultado definitivo y fin, como al decir una frase completa. */
  say(alternatives: string | string[]) {
    this.emitResult(alternatives);
    this.end();
  }

  emitSpeechEnd() {
    this.fire('speechend');
  }

  /** Error del navegador (`not-allowed`, `no-speech`…) seguido de `end`, como en Chrome. */
  emitError(code: string) {
    this.fire('error', { error: code, message: '' });
    this.end();
  }

  end() {
    if (this.ended) return;
    this.ended = true;
    this.fire('end');
  }

  private fire(type: 'start' | 'result' | 'error' | 'speechend' | 'end', extra: object = {}) {
    const event = Object.assign(new Event(type), extra);
    act(() => {
      this[`on${type}`]?.(event);
      this.dispatchEvent(event);
    });
  }
}

const fakeRecognitionInstances: FakeSpeechRecognition[] = [];

export type SpeechRecognitionMock = {
  /** Todas las instancias creadas desde que se instaló, en orden. */
  instances: FakeSpeechRecognition[];
  /** La última instancia creada (falla si no hay ninguna). */
  last(): FakeSpeechRecognition;
};

/**
 * Instala un `SpeechRecognition` falso. Con `prefixed`, solo como `webkitSpeechRecognition`
 * (Chrome y Edge). Con `autoEnd: false`, `stop()` y `abort()` no terminan hasta `end()`.
 */
export function installSpeechRecognition(
  options: { prefixed?: boolean; autoEnd?: boolean } = {},
): SpeechRecognitionMock {
  uninstallSpeechRecognition();
  const autoEnd = options.autoEnd ?? true;
  class Recognition extends FakeSpeechRecognition {
    constructor() {
      super();
      this.autoEnd = autoEnd;
    }
  }
  Object.defineProperty(
    window,
    options.prefixed ? 'webkitSpeechRecognition' : 'SpeechRecognition',
    {
      configurable: true,
      writable: true,
      value: Recognition,
    },
  );
  return {
    instances: fakeRecognitionInstances,
    last: () => {
      const instance = fakeRecognitionInstances.at(-1);
      if (!instance) throw new Error('No se creó ningún SpeechRecognition');
      return instance;
    },
  };
}

/** Quita el reconocimiento (navegador sin soporte). Llamar en `afterEach`. */
export function uninstallSpeechRecognition(): void {
  const target = window as unknown as Record<string, unknown>;
  delete target.SpeechRecognition;
  delete target.webkitSpeechRecognition;
  fakeRecognitionInstances.length = 0;
}

// ===== Fin de Reconocimiento (STT) =====
