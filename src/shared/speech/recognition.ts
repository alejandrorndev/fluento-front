import type { Accent } from './synthesis';

/**
 * Reconocimiento de voz con la Web Speech API del navegador (`SpeechRecognition`, o
 * `webkitSpeechRecognition` en Chrome y Edge). Una sola frase por escucha, con resultados
 * parciales, hasta 5 alternativas y un tiempo máximo de 8 s.
 */

/** Constructor del reconocedor. TypeScript trae los eventos, pero no la interfaz principal. */
export interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: ((this: SpeechRecognitionInstance, event: Event) => void) | null;
  onresult: ((this: SpeechRecognitionInstance, event: SpeechRecognitionEvent) => void) | null;
  onerror: ((this: SpeechRecognitionInstance, event: SpeechRecognitionErrorEvent) => void) | null;
  onspeechend: ((this: SpeechRecognitionInstance, event: Event) => void) | null;
  onend: ((this: SpeechRecognitionInstance, event: Event) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

/** El acento elegido en los ajustes de voz. */
export type SpeechLang = Accent;

export type RecognitionErrorCode =
  'not-allowed' | 'no-speech' | 'audio-capture' | 'network' | 'unsupported';

export type RecognitionResult = {
  /** La alternativa más probable (`alternatives[0]`). */
  transcript: string;
  /** De 1 a 5, sin vacías ni repetidas y en orden de confianza. */
  alternatives: string[];
};

export type RecognitionState =
  | { status: 'idle' }
  | { status: 'listening'; interim: string }
  | { status: 'processing'; interim: string }
  | { status: 'result'; result: RecognitionResult }
  | { status: 'error'; error: RecognitionErrorCode };

export type RecognitionStatus = RecognitionState['status'];

export const RECOGNITION_TIMEOUT_MS = 8000;
/** Si tras pedir que pare el navegador no termina, se da por terminado. */
export const RECOGNITION_GRACE_MS = 3000;
export const MAX_ALTERNATIVES = 5;
/** El back acepta alternativas de hasta 200 caracteres. */
const MAX_ALTERNATIVE_LENGTH = 200;

export const recognitionErrorMessages: Record<RecognitionErrorCode, string> = {
  'not-allowed':
    'No tengo permiso para usar el micrófono. Actívalo en el candado de la barra de direcciones e inténtalo de nuevo.',
  'no-speech': 'No te escuché. Acércate al micrófono e inténtalo de nuevo.',
  'audio-capture': 'No encontré ningún micrófono. Revisa que esté conectado e inténtalo de nuevo.',
  network: 'No se pudo reconocer la voz por un problema de conexión. Inténtalo de nuevo.',
  unsupported: 'Tu navegador no reconoce voz. Usa Chrome o Edge.',
};

export function getRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export function isRecognitionSupported(): boolean {
  return getRecognitionConstructor() !== null;
}

/** Traduce el código de error del navegador a uno de los estados de error de Fluento. */
export function mapRecognitionError(code: string): RecognitionErrorCode {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'not-allowed';
    case 'no-speech':
      return 'no-speech';
    case 'audio-capture':
      return 'audio-capture';
    case 'language-not-supported':
      return 'unsupported';
    default:
      return 'network';
  }
}

function cleanAlternatives(texts: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of texts) {
    const text = raw.trim().slice(0, MAX_ALTERNATIVE_LENGTH);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    result.push(text);
    if (result.length === MAX_ALTERNATIVES) break;
  }
  return result;
}

export type ListenOptions = {
  lang: SpeechLang;
  onState: (state: RecognitionState) => void;
  timeoutMs?: number;
};

export type ListenHandle = {
  /** Deja de escuchar y procesa lo oído. */
  stop(): void;
  /** Cancela sin resultado y vuelve a `idle`. */
  abort(): void;
};

const noopHandle: ListenHandle = { stop: () => {}, abort: () => {} };

/**
 * Escucha una frase. Avisa cada cambio de estado con `onState`: `listening` (con el texto parcial),
 * `processing` al dejar de oír, y al final `result`, `error` o, si se cancela, `idle`.
 */
export function listen({
  lang,
  onState,
  timeoutMs = RECOGNITION_TIMEOUT_MS,
}: ListenOptions): ListenHandle {
  const Recognition = getRecognitionConstructor();
  if (!Recognition) {
    onState({ status: 'error', error: 'unsupported' });
    return noopHandle;
  }

  const recognition = new Recognition();
  recognition.lang = lang;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = MAX_ALTERNATIVES;

  let done = false;
  let interim = '';
  let final: string[] | null = null;
  let error: RecognitionErrorCode | null = null;
  let aborted = false;
  let processing = false;
  let graceTimer: ReturnType<typeof setTimeout> | undefined;

  const detach = () => {
    recognition.onstart = null;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onspeechend = null;
    recognition.onend = null;
  };

  const finish = (state: RecognitionState) => {
    if (done) return;
    done = true;
    clearTimeout(timeoutTimer);
    clearTimeout(graceTimer);
    detach();
    onState(state);
  };

  const settle = () => {
    if (aborted) return finish({ status: 'idle' });
    if (error) return finish({ status: 'error', error });
    const alternatives = cleanAlternatives(final ?? [interim]);
    if (alternatives.length === 0) return finish({ status: 'error', error: 'no-speech' });
    finish({ status: 'result', result: { transcript: alternatives[0], alternatives } });
  };

  const toProcessing = () => {
    if (done || processing) return;
    processing = true;
    onState({ status: 'processing', interim });
  };

  /** Pide al navegador que pare; si no termina a tiempo, se cierra con lo que haya. */
  const requestStop = () => {
    if (done) return;
    toProcessing();
    clearTimeout(graceTimer);
    graceTimer = setTimeout(() => {
      try {
        recognition.abort();
      } catch {
        // Ya estaba parado.
      }
      settle();
    }, RECOGNITION_GRACE_MS);
    try {
      recognition.stop();
    } catch {
      settle();
    }
  };

  recognition.onresult = (event) => {
    if (done) return;
    let partial = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) {
        const texts: string[] = [];
        for (let j = 0; j < result.length; j++) texts.push(result[j].transcript);
        final = texts;
      } else {
        partial += result[0]?.transcript ?? '';
      }
    }
    if (final) {
      interim = final[0] ?? interim;
      toProcessing();
    } else if (partial.trim()) {
      interim = partial.trim();
      if (!processing) onState({ status: 'listening', interim });
    }
  };
  recognition.onerror = (event) => {
    if (done) return;
    if (event.error === 'aborted') aborted = true;
    else error = mapRecognitionError(event.error);
  };
  recognition.onspeechend = () => toProcessing();
  recognition.onend = () => settle();

  const timeoutTimer = setTimeout(requestStop, timeoutMs);

  onState({ status: 'listening', interim: '' });
  try {
    recognition.start();
  } catch {
    error = 'audio-capture';
    settle();
  }

  return {
    stop: requestStop,
    abort: () => {
      if (done) return;
      aborted = true;
      try {
        recognition.abort();
      } catch {
        // Ya estaba parado.
      }
      finish({ status: 'idle' });
    },
  };
}
