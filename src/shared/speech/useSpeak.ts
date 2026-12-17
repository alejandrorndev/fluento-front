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

/**
 * Tiempo máximo que se espera a que termine una lectura. Chrome a veces no dispara `end` ni
 * `error` (sobre todo con textos largos o tras un rato en segundo plano): pasado este tiempo se
 * cancela y el botón se libera, en vez de quedarse en "Reproduciendo…" para siempre.
 */
export function speakTimeoutMs(text: string): number {
  return Math.max(8000, text.length * 120);
}

function clearTimer(timer: { current: ReturnType<typeof setTimeout> | null }) {
  if (timer.current !== null) clearTimeout(timer.current);
  timer.current = null;
}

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

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const speak = useCallback((text: string, options?: { rate?: SpeechRate }) => {
    if (statusRef.current !== 'ready') return Promise.resolve<SpeakOutcome>('error');
    const request = ++counterRef.current;
    requestRef.current = request;
    setSpeaking(true);
    let started = false;
    let timedOut = false;
    const release = () => {
      if (requestRef.current !== request) return;
      requestRef.current = null;
      clearTimer(timerRef);
      setSpeaking(false);
    };
    clearTimer(timerRef);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      if (requestRef.current !== request) return;
      timedOut = true;
      cancelSpeech();
      // Por si la cancelación tampoco avisa: se libera igual.
      release();
    }, speakTimeoutMs(text));
    return speakText(text, {
      rate: options?.rate,
      onStart: () => {
        started = true;
      },
      onEnd: release,
    }).then<SpeakOutcome>((outcome) =>
      // Si se cortó por tiempo sin que llegara a empezar, no sonó: es un error, no una cancelación.
      timedOut && !started ? 'error' : outcome,
    );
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
      clearTimer(timerRef);
      if (requestRef.current !== null) {
        requestRef.current = null;
        cancelSpeech();
      }
    },
    [],
  );

  return { status, available: status === 'ready', speaking, speak, cancel };
}
