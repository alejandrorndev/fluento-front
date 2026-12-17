import { useCallback, useEffect, useRef, useState } from 'react';
import { suppressSounds } from '@/shared/sound';
import {
  isRecognitionSupported,
  listen,
  type ListenHandle,
  type RecognitionState,
  type SpeechLang,
} from './recognition';
import { readSpeechPreferences } from './preferences';
import { cancelSpeech } from './synthesis';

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
 * momento de empezar. Al desmontar, cancela la escucha en curso. Mientras escucha, silencia los
 * sonidos del juego (`suppressSounds`).
 */
export function useSpeechRecognition({ lang }: { lang?: SpeechLang } = {}): UseSpeechRecognition {
  const [supported] = useState(isRecognitionSupported);
  const [state, setState] = useState<RecognitionState>(IDLE);
  const handle = useRef<ListenHandle | null>(null);

  const start = useCallback(() => {
    handle.current?.abort();
    // Corta la voz (p. ej. el audio automático) para que el micrófono no la capte.
    cancelSpeech();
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

  // Mientras el micrófono escucha (o procesa lo oído) no suenan los efectos del juego: se colarían
  // en la grabación. Se libera al terminar, con error o al desmontar.
  const capturing = state.status === 'listening' || state.status === 'processing';
  useEffect(() => {
    if (!capturing) return;
    return suppressSounds();
  }, [capturing]);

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
