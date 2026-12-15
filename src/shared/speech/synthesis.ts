import { readSpeechPreferences } from './preferences';

/**
 * Envoltorio de `speechSynthesis` (Web Speech API). Siempre habla en inglés: en-US o en-GB.
 *
 * - Las voces se cargan con `voiceschanged` en un store global (`subscribeVoices`/`getVoicesSnapshot`).
 * - Entre las del acento se prefieren las "Natural" u "Online" (las de Edge y Chrome suenan mejor).
 * - Solo suena una cosa a la vez: `speak` cancela lo anterior.
 */

export type Accent = 'en-US' | 'en-GB';
export type SpeechRate = 1 | 0.75;
export const NORMAL_RATE: SpeechRate = 1;
export const SLOW_RATE: SpeechRate = 0.75;
export type SpeakOutcome = 'ended' | 'canceled' | 'error';

export type VoicesState =
  | { status: 'unsupported'; voices: [] }
  | { status: 'loading'; voices: [] }
  | { status: 'ready'; voices: SpeechSynthesisVoice[] };

/** Tiempo máximo de espera de `voiceschanged` antes de dar por hecho que no hay voces. */
export const VOICES_TIMEOUT_MS = 3000;

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    window.speechSynthesis != null &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

function normalizeLang(lang: string): string {
  return lang.replace('_', '-').toLowerCase();
}

function isEnglish(voice: SpeechSynthesisVoice): boolean {
  return normalizeLang(voice.lang).startsWith('en');
}

function isPreferred(voice: SpeechSynthesisVoice): boolean {
  return /natural|online/i.test(voice.name);
}

/** Pone primero las voces "Natural"/"Online", sin cambiar el orden relativo del resto. */
function preferredFirst(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  return [...voices.filter(isPreferred), ...voices.filter((voice) => !isPreferred(voice))];
}

/** Voces en inglés que el navegador ya cargó; [] si aún no cargan o no hay. */
export function getEnglishVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  return window.speechSynthesis.getVoices().filter(isEnglish);
}

/** Voces de un acento, con las "Natural"/"Online" primero. */
export function voicesForAccent(
  voices: SpeechSynthesisVoice[],
  accent: Accent,
): SpeechSynthesisVoice[] {
  const lang = normalizeLang(accent);
  return preferredFirst(voices.filter((voice) => normalizeLang(voice.lang) === lang));
}

/**
 * La voz elegida (`voiceURI`) si existe y es del acento; si no, la preferida del acento;
 * si no, cualquier voz inglesa; si no, null (el navegador usa la suya según `lang`).
 */
export function pickVoice(
  voices: SpeechSynthesisVoice[],
  accent: Accent,
  voiceURI?: string | null,
): SpeechSynthesisVoice | null {
  const ofAccent = voicesForAccent(voices, accent);
  const chosen = voiceURI ? ofAccent.find((voice) => voice.voiceURI === voiceURI) : undefined;
  return chosen ?? ofAccent[0] ?? preferredFirst(voices.filter(isEnglish))[0] ?? null;
}

// ---------------------------------------------------------------------------------------------
// Hablar

type ActiveSpeech = { settle: (outcome: SpeakOutcome) => void };
let active: ActiveSpeech | null = null;

export type SpeakOptions = {
  rate?: SpeechRate;
  accent?: Accent;
  voiceURI?: string | null;
  onStart?: () => void;
  /** Se llama una sola vez, de forma síncrona, al terminar (antes de resolver la promesa). */
  onEnd?: (outcome: SpeakOutcome) => void;
};

/**
 * Cancela lo que esté sonando y dice `text`. Usa las preferencias guardadas salvo lo que se pase.
 * La promesa nunca se rechaza: se resuelve con 'ended', 'canceled' (otro `speak` o `cancelSpeech`)
 * o 'error'.
 */
export function speak(text: string, options: SpeakOptions = {}): Promise<SpeakOutcome> {
  cancelSpeech();
  if (!isSpeechSynthesisSupported() || text.trim() === '') {
    options.onEnd?.('error');
    return Promise.resolve('error');
  }

  const preferences = readSpeechPreferences();
  const accent = options.accent ?? preferences.accent;
  const voiceURI = options.voiceURI !== undefined ? options.voiceURI : preferences.voiceURI;

  const utterance = new window.SpeechSynthesisUtterance(text);
  utterance.lang = accent;
  utterance.rate = options.rate ?? preferences.rate;
  const voice = pickVoice(getEnglishVoices(), accent, voiceURI);
  if (voice) utterance.voice = voice;

  return new Promise<SpeakOutcome>((resolve) => {
    let settled = false;
    const entry: ActiveSpeech = {
      settle: (outcome) => {
        if (settled) return;
        settled = true;
        if (active === entry) active = null;
        options.onEnd?.(outcome);
        resolve(outcome);
      },
    };
    utterance.onstart = () => options.onStart?.();
    utterance.onend = () => entry.settle('ended');
    utterance.onerror = (event) => {
      // Chrome avisa con 'interrupted' (lo que sonaba) o 'canceled' (lo que estaba en cola).
      const canceled = event.error === 'interrupted' || event.error === 'canceled';
      entry.settle(canceled ? 'canceled' : 'error');
    };
    active = entry;
    window.speechSynthesis.speak(utterance);
  });
}

/** Detiene lo que esté sonando (de cualquier componente). */
export function cancelSpeech(): void {
  const previous = active;
  active = null;
  if (isSpeechSynthesisSupported()) window.speechSynthesis.cancel();
  previous?.settle('canceled');
}

// ---------------------------------------------------------------------------------------------
// Store de voces

const UNSUPPORTED: VoicesState = { status: 'unsupported', voices: [] };
const LOADING: VoicesState = { status: 'loading', voices: [] };

let voicesState: VoicesState | null = null;
let voicesTimer: ReturnType<typeof setTimeout> | null = null;
let watchedSynth: SpeechSynthesis | null = null;
const voicesListeners = new Set<() => void>();

function setVoicesState(next: VoicesState) {
  voicesState = next;
  voicesListeners.forEach((listener) => listener());
}

function handleVoicesChanged() {
  if (!watchedSynth) return;
  const all = watchedSynth.getVoices();
  // Algunos navegadores disparan el evento antes de tener voces: se sigue esperando.
  if (all.length === 0 && voicesState?.status === 'loading') return;
  if (voicesTimer) clearTimeout(voicesTimer);
  voicesTimer = null;
  setVoicesState({ status: 'ready', voices: all.filter(isEnglish) });
}

function ensureVoicesLoaded(): VoicesState {
  if (voicesState) return voicesState;
  if (!isSpeechSynthesisSupported()) {
    voicesState = UNSUPPORTED;
    return voicesState;
  }
  const synth = window.speechSynthesis;
  watchedSynth = synth;
  synth.addEventListener('voiceschanged', handleVoicesChanged);
  const all = synth.getVoices();
  if (all.length > 0) {
    voicesState = { status: 'ready', voices: all.filter(isEnglish) };
  } else {
    voicesState = LOADING;
    voicesTimer = setTimeout(() => {
      voicesTimer = null;
      if (voicesState?.status === 'loading') setVoicesState({ status: 'ready', voices: [] });
    }, VOICES_TIMEOUT_MS);
  }
  return voicesState;
}

export function subscribeVoices(listener: () => void): () => void {
  voicesListeners.add(listener);
  ensureVoicesLoaded();
  return () => {
    voicesListeners.delete(listener);
  };
}

export function getVoicesSnapshot(): VoicesState {
  return ensureVoicesLoaded();
}

/** Olvida las voces cargadas y lo que suena. Solo para pruebas (lo usa `src/test/speech-mocks.ts`). */
export function resetSpeechSynthesisState(): void {
  watchedSynth?.removeEventListener('voiceschanged', handleVoicesChanged);
  watchedSynth = null;
  if (voicesTimer) clearTimeout(voicesTimer);
  voicesTimer = null;
  active = null;
  voicesState = null;
  voicesListeners.forEach((listener) => listener());
}
