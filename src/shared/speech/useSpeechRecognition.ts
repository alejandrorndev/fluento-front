import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isRecognitionSupported,
  listen,
  type ListenHandle,
  type RecognitionState,
  type SpeechLang,
} from './recognition';
import { readSpeechPreferences } from './preferences';

export type UseSpeechRecognition = {
  supported: boolean;
  state: RecognitionState;
  /** Empieza a escuchar; si ya escuchaba, cancela lo anterior. */
  start: () => void;
  /** Deja de escuchar y procesa lo oído. */
  stop: () => void;
  /** Cancela y vuelve a `idle`. */
  reset: () => void;
};

const IDLE: RecognitionState = { status: 'idle' };

/**
 * Estado del reconocimiento de una frase. Sin `lang`, usa el acento de los ajustes de voz en el
 * momento de empezar. Al desmontar, cancela la escucha en curso.
 */
export function useSpeechRecognition({ lang }: { lang?: SpeechLang } = {}): UseSpeechRecognition {
  const [supported] = useState(isRecognitionSupported);
  const [state, setState] = useState<RecognitionState>(IDLE);
  const handle = useRef<ListenHandle | null>(null);

  const start = useCallback(() => {
    handle.current?.abort();
    const current: { handle: ListenHandle | null } = { handle: null };
    current.handle = listen({
      lang: lang ?? readSpeechPreferences().accent,
      onState: (next) => {
        // Ignora avisos de una escucha que ya se reemplazó.
        if (current.handle && handle.current !== current.handle) return;
        setState(next);
        if (next.status === 'idle' || next.status === 'result' || next.status === 'error') {
          if (handle.current === current.handle) handle.current = null;
        }
      },
    });
    handle.current = current.handle;
  }, [lang]);

  const stop = useCallback(() => handle.current?.stop(), []);

  const reset = useCallback(() => {
    const active = handle.current;
    handle.current = null;
    active?.abort();
    setState(IDLE);
  }, []);

  useEffect(
    () => () => {
      const active = handle.current;
      handle.current = null;
      active?.abort();
    },
    [],
  );

  return { supported, state, start, stop, reset };
}
