import type {
  Instrument,
  SoundDesign,
  SoundName,
  SoundNote,
  SoundPack,
} from '@/shared/sound/types';

/** Los 8 sonidos, en el orden en que se muestran y se reproducen con "Reproducir todos". */
export const SOUND_NAMES: SoundName[] = [
  'correct',
  'incorrect',
  'complete',
  'perfect',
  'achievement',
  'levelUp',
  'lifeLost',
  'gameOver',
];

/** Nombre en español de cada sonido (cuándo suena). */
export const SOUND_LABELS: Record<SoundName, string> = {
  correct: 'Acierto',
  incorrect: 'Fallo',
  complete: 'Lección completa',
  perfect: 'Lección perfecta',
  achievement: 'Logro',
  levelUp: 'Subir de nivel',
  lifeLost: 'Vida perdida',
  gameOver: 'Fin de partida',
};

export const WAVES: { value: Instrument['wave']; label: string }[] = [
  { value: 'sine', label: 'Seno (suave)' },
  { value: 'triangle', label: 'Triángulo (dulce)' },
  { value: 'square', label: 'Cuadrada (videojuego)' },
  { value: 'sawtooth', label: 'Sierra (áspera)' },
  { value: 'fm', label: 'FM (campana, madera)' },
];

type FilterType = NonNullable<Instrument['filter']>['type'];

export const FILTER_TYPES: { value: FilterType; label: string }[] = [
  { value: 'lowpass', label: 'Pasa bajos (lowpass): más apagado' },
  { value: 'highpass', label: 'Pasa altos (highpass): más fino' },
  { value: 'bandpass', label: 'Pasa banda (bandpass): nasal' },
];

/** Valores con los que empieza la FM o el filtro al activarlos. */
export const DEFAULT_FM: NonNullable<Instrument['fm']> = { ratio: 4, index: 3, indexDecay: 0.12 };
export const DEFAULT_FILTER: NonNullable<Instrument['filter']> = {
  type: 'lowpass',
  freq: 3000,
  q: 1,
  envAmount: 0,
};

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Nombre de nota legible: 60 → "C4", 76 → "E5". Los valores no enteros se redondean. */
export function midiToName(midi: number): string {
  const rounded = Math.round(midi);
  const name = NOTE_NAMES[((rounded % 12) + 12) % 12];
  return `${name}${Math.floor(rounded / 12) - 1}`;
}

/** Copia profunda (los diseños son JSON puro). */
export function cloneDesign(design: SoundDesign): SoundDesign {
  return JSON.parse(JSON.stringify(design)) as SoundDesign;
}

export function sameDesign(a: SoundDesign, b: SoundDesign): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Sube o baja todas las notas (y sus deslizamientos) `semitones` semitonos. */
export function transpose(design: SoundDesign, semitones: number): SoundDesign {
  return {
    ...design,
    notes: design.notes.map((note) => ({
      ...note,
      midi: note.midi + semitones,
      ...(note.glideTo !== undefined && { glideTo: note.glideTo + semitones }),
    })),
  };
}

/** Nota nueva: copia la última y la coloca justo después. */
export function nextNote(notes: SoundNote[]): SoundNote {
  const last = notes.at(-1);
  if (!last) return { midi: 72, at: 0, dur: 0.15 };
  return { midi: last.midi, at: round(last.at + last.dur), dur: last.dur, gain: last.gain ?? 1 };
}

/** Duración total aproximada del sonido (s): fin de la última nota más el release. */
export function designDuration(design: SoundDesign): number {
  const end = Math.max(0, ...design.notes.map((note) => note.at + note.dur));
  return end + design.instrument.release;
}

/** Paquete con los diseños dados (ajustes locales, borrador) encima de los oficiales. */
export function packWith(
  pack: SoundPack,
  sounds: Partial<Record<SoundName, SoundDesign>>,
): SoundPack {
  return { ...pack, sounds: { ...pack.sounds, ...sounds } };
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

const WAVE_VALUES = new Set(WAVES.map((wave) => wave.value));
const FILTER_VALUES = new Set(FILTER_TYPES.map((filter) => filter.value));

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/**
 * Lee un `SoundDesign` pegado como JSON. Devuelve el diseño o un mensaje de error en español que
 * dice qué falta.
 */
export function parseDesign(text: string): { design: SoundDesign } | { error: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: 'No es JSON válido (revisa comas, comillas y llaves).' };
  }
  if (!isObject(data))
    return { error: 'Se esperaba un objeto { instrument, notes, gain, reverb }.' };
  const { instrument, notes, gain, reverb } = data;
  if (!isNumber(gain)) return { error: 'Falta "gain" (número de 0 a 1).' };
  if (!isNumber(reverb)) return { error: 'Falta "reverb" (número de 0 a 1).' };
  if (!isObject(instrument)) return { error: 'Falta "instrument".' };
  if (typeof instrument.wave !== 'string' || !WAVE_VALUES.has(instrument.wave as never)) {
    return { error: '"instrument.wave" debe ser sine, triangle, square, sawtooth o fm.' };
  }
  for (const key of ['attack', 'decay', 'sustain', 'release'] as const) {
    if (!isNumber(instrument[key])) return { error: `Falta "instrument.${key}" (número).` };
  }
  if (instrument.fm !== undefined) {
    const fm = instrument.fm;
    if (!isObject(fm) || !isNumber(fm.ratio) || !isNumber(fm.index) || !isNumber(fm.indexDecay)) {
      return { error: '"instrument.fm" necesita ratio, index e indexDecay (números).' };
    }
  }
  if (instrument.filter !== undefined) {
    const filter = instrument.filter;
    if (
      !isObject(filter) ||
      !FILTER_VALUES.has(filter.type as never) ||
      !isNumber(filter.freq) ||
      !isNumber(filter.q)
    ) {
      return { error: '"instrument.filter" necesita type, freq y q.' };
    }
  }
  if (!Array.isArray(notes) || notes.length === 0) {
    return { error: 'Falta "notes" (lista con al menos una nota).' };
  }
  const badNote = notes.findIndex(
    (note) => !isObject(note) || !isNumber(note.midi) || !isNumber(note.at) || !isNumber(note.dur),
  );
  if (badNote >= 0) return { error: `La nota ${badNote + 1} necesita midi, at y dur (números).` };
  return { design: data as unknown as SoundDesign };
}
