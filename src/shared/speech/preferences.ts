import { useCallback, useSyncExternalStore } from 'react';
import type { Accent, SpeechRate } from './synthesis';

/** Preferencias de voz. Solo viven en este navegador (localStorage); no se guardan en el back. */
export const SPEECH_PREFERENCES_KEY = 'fluento.speech';

export type SpeechPreferences = {
  accent: Accent;
  /** Voz concreta elegida en los ajustes; null = la preferida del acento. */
  voiceURI: string | null;
  rate: SpeechRate;
  /** Decir el audio solo, a velocidad lenta, al aparecer cada ítem (Escuchar, Diálogos…). */
  autoplay: boolean;
};

export const DEFAULT_SPEECH_PREFERENCES: SpeechPreferences = {
  accent: 'en-US',
  voiceURI: null,
  rate: 1,
  autoplay: true,
};

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(SPEECH_PREFERENCES_KEY);
  } catch {
    return null;
  }
}

/** Valida campo por campo: lo que no sirva vuelve a su valor por defecto. */
function parse(raw: string | null): SpeechPreferences {
  if (!raw) return DEFAULT_SPEECH_PREFERENCES;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return DEFAULT_SPEECH_PREFERENCES;
  }
  if (typeof value !== 'object' || value === null) return DEFAULT_SPEECH_PREFERENCES;
  const data = value as Record<string, unknown>;
  return {
    accent: data.accent === 'en-GB' ? 'en-GB' : 'en-US',
    voiceURI: typeof data.voiceURI === 'string' && data.voiceURI !== '' ? data.voiceURI : null,
    rate: data.rate === 0.75 ? 0.75 : 1,
    autoplay: data.autoplay !== false,
  };
}

let cache: { raw: string | null; preferences: SpeechPreferences } | null = null;
const listeners = new Set<() => void>();

export function readSpeechPreferences(): SpeechPreferences {
  const raw = readRaw();
  if (cache?.raw !== raw) cache = { raw, preferences: parse(raw) };
  return cache.preferences;
}

/** Guarda un cambio parcial y avisa a los componentes suscritos. Devuelve el resultado. */
export function writeSpeechPreferences(patch: Partial<SpeechPreferences>): SpeechPreferences {
  const next = { ...readSpeechPreferences(), ...patch };
  try {
    window.localStorage.setItem(SPEECH_PREFERENCES_KEY, JSON.stringify(next));
  } catch {
    // Sin localStorage (modo privado estricto): el cambio dura solo esta visita.
    cache = { raw: readRaw(), preferences: next };
  }
  listeners.forEach((listener) => listener());
  return next;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Cambios hechos en otra pestaña.
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SPEECH_PREFERENCES_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Preferencias reactivas: al cambiar se actualizan todos los componentes que las usan. */
export function useSpeechPreferences(): {
  preferences: SpeechPreferences;
  updatePreferences: (patch: Partial<SpeechPreferences>) => void;
} {
  const preferences = useSyncExternalStore(
    subscribe,
    readSpeechPreferences,
    () => DEFAULT_SPEECH_PREFERENCES,
  );
  const updatePreferences = useCallback((patch: Partial<SpeechPreferences>) => {
    writeSpeechPreferences(patch);
  }, []);
  return { preferences, updatePreferences };
}
