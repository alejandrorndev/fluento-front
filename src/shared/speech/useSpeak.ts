import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { suppressSounds } from '@/shared/sound';
import {
  cancelSpeech,
  getVoicesSnapshot,
  speak as speakText,
  subscribeVoices,
  type SpeakOutcome,
  type SpeechRate,
  type VoicesState,
} from './synthesis';

const UNSUPPORTED: VoicesState = { status: 'unsupported', voices: [] };

/** Voces en inglés del navegador; se actualiza con `voiceschanged`. */
export function useVoices(): VoicesState {
  return useSyncExternalStore(subscribeVoices, getVoicesSnapshot, () => UNSUPPORTED);
}

export type SpeakStatus = 'unsupported' | 'loading' | 'ready' | 'no-voice';

export function useSpeak(): {
  status: SpeakStatus;
  /** true si se puede mostrar un 🔊: hay síntesis y al menos una voz en inglés. */
  available: boolean;
  /** true mientras suena lo que pidió este hook. */
  speaking: boolean;
  speak: (text: string, options?: { rate?: SpeechRate }) => Promise<SpeakOutcome>;
  /** Detiene lo que pidió este hook (si sigue sonando). */
  cancel: () => void;
} {
  const voices = useVoices();
  const status: SpeakStatus =
    voices.status === 'ready' ? (voices.voices.length > 0 ? 'ready' : 'no-voice') : voices.status;
  const [speaking, setSpeaking] = useState(false);
  // Identifica la petición en curso de este hook; null si no está sonando nada suyo.
  const requestRef = useRef<number | null>(null);
  const counterRef = useRef(0);
  const statusRef = useRef(status);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const speak = useCallback((text: string, options?: { rate?: SpeechRate }) => {
    if (statusRef.current !== 'ready') return Promise.resolve<SpeakOutcome>('error');
    const request = ++counterRef.current;
    requestRef.current = request;
    setSpeaking(true);
    return speakText(text, {
      rate: options?.rate,
      onEnd: () => {
        if (requestRef.current !== request) return;
        requestRef.current = null;
        setSpeaking(false);
      },
    });
  }, []);

  const cancel = useCallback(() => {
    if (requestRef.current !== null) cancelSpeech();
  }, []);

  // Mientras habla la voz no suenan los efectos del juego; se libera al terminar o al desmontar.
  useEffect(() => {
    if (!speaking) return;
    return suppressSounds();
  }, [speaking]);

  // Al salir de la pantalla no sigue sonando.
  useEffect(
    () => () => {
      if (requestRef.current !== null) {
        requestRef.current = null;
        cancelSpeech();
      }
    },
    [],
  );

  return { status, available: status === 'ready', speaking, speak, cancel };
}
