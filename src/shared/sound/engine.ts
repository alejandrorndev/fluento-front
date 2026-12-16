import { getLabOverride } from './lab-overrides';
import { getPack } from './packs';
import { DEFAULT_SOUND_PREFERENCES, readSoundPreferences } from './preferences';
import type {
  Instrument,
  SoundDesign,
  SoundName,
  SoundNote,
  SoundPack,
  SoundPackId,
} from './types';

export type { SoundName } from './types';

export interface PlayOptions {
  /** Aciertos seguidos: `correct` sube de tono con la racha (tope 8). */
  combo?: number;
}

/** Si el mismo sonido se pide dos veces en menos de esto, el segundo se ignora. */
export const SOUND_DEBOUNCE_MS = 80;

/** Cuántos pasos sube `correct` con la racha, sobre la escala mayor (combo 1 = sin cambio). */
export const COMBO_STEPS = [0, 2, 4, 5, 7, 9, 11, 12] as const;

/** Semitonos que sube `correct` para un combo (tope en 8). */
export function comboSemitones(combo: number | undefined): number {
  if (!combo || !Number.isFinite(combo) || combo < 1) return 0;
  const index = Math.min(Math.floor(combo), COMBO_STEPS.length) - 1;
  return COMBO_STEPS[index];
}

/** Volumen pico de una nota con todo al máximo (deja margen para acordes antes del compresor). */
const NOTE_PEAK = 0.22;
/** Ataque y relajación mínimos: por debajo de esto el arranque o el corte hacen "clic". */
const MIN_ATTACK = 0.003;
const MIN_RELEASE = 0.02;
/** Margen entre "ahora" y el inicio del sonido, para que el reloj de audio no llegue tarde. */
const LEAD_IN = 0.01;
/** Cuánto del envío a reverberación llega a ella (con `reverb: 1`). */
const REVERB_SEND = 0.6;
/** Ruido del transiente: buffer corto compartido y caída rapidísima. */
const NOISE_SECONDS = 0.2;
const NOISE_DECAY = 0.04;
/** Logro y nivel, tras el sonido en curso, dejan este hueco. */
const CELEBRATION_GAP = 0.08;

/**
 * Logro y subida de nivel celebran algo que llega con la misma respuesta que un acierto o un final.
 * Se piden antes que ellos (en el mismo tick), así que se aplazan un tick y luego se programan para
 * empezar cuando termine el sonido en curso, en vez de sonar encima.
 */
const CELEBRATIONS: ReadonlySet<SoundName> = new Set<SoundName>(['achievement', 'levelUp']);

type AudioContextConstructor = new () => AudioContext;

interface AudioGraph {
  ctx: AudioContext;
  /** Volumen general: todos los sonidos y la reverberación pasan por aquí. */
  master: GainNode;
  /** Una reverberación por paquete (impulso generado una sola vez), conectada al master. */
  reverbs: Map<string, ConvolverNode>;
  /** Ruido blanco corto para los transientes, generado una sola vez. */
  noise: AudioBuffer | null;
  /** Último volumen aplicado (para suavizar los cambios). */
  volume: number | null;
}

let graph: AudioGraph | null = null;
let suppressions = 0;
const lastPlayed = new Map<SoundName, number>();
/** Instante (reloj del AudioContext) en que termina el último sonido normal. */
let busyUntil = 0;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
const clamp01 = (value: number | undefined) => clamp(value ?? 0, 0, 1);

function frequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Final de la última nota (sin contar la relajación), en segundos desde el inicio. */
export function designLength(design: SoundDesign): number {
  return design.notes.reduce((end, note) => Math.max(end, note.at + note.dur), 0);
}

function audioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null;
  // Sin Web Audio (jsdom, navegadores viejos) ninguno de los dos existe.
  const w = window as unknown as {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/**
 * Un solo AudioContext, creado la primera vez que suena algo (siempre tras un gesto del usuario).
 * Cadena de salida: master (volumen) → compresor suave → altavoces. El compresor solo actúa en los
 * picos (acordes con reverberación) para que nada sature.
 */
function getGraph(): AudioGraph | null {
  if (graph) return graph;
  const Ctor = audioContextConstructor();
  if (!Ctor) return null;
  try {
    const ctx = new Ctor();
    const master = ctx.createGain();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 12;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.25;
    master.connect(compressor);
    compressor.connect(ctx.destination);
    graph = { ctx, master, reverbs: new Map(), noise: null, volume: null };
    return graph;
  } catch {
    graph = null;
    return null;
  }
}

/** Aplica el volumen general; si ya sonaba algo, el cambio es una rampa corta (sin clic). */
function applyVolume(audio: AudioGraph, volume: number) {
  const { ctx, master } = audio;
  if (audio.volume === null) master.gain.setValueAtTime(volume, ctx.currentTime);
  else if (audio.volume !== volume) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.015);
  audio.volume = volume;
}

/** Impulso de sala: ruido estéreo con caída exponencial (`(1 - t)^decay`). */
function createImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.max(1, Math.round(rate * clamp(seconds, 0.05, 6)));
  const buffer = ctx.createBuffer(2, length, rate);
  const curve = clamp(decay, 0.1, 20);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** curve;
    }
  }
  return buffer;
}

/** La reverberación del paquete; se crea (con su impulso) la primera vez y luego se reutiliza. */
function reverbFor(audio: AudioGraph, pack: SoundPack): ConvolverNode {
  const key = `${pack.id}|${pack.reverb.seconds}|${pack.reverb.decay}`;
  const cached = audio.reverbs.get(key);
  if (cached) return cached;
  const convolver = audio.ctx.createConvolver();
  convolver.buffer = createImpulse(audio.ctx, pack.reverb.seconds, pack.reverb.decay);
  convolver.connect(audio.master);
  audio.reverbs.set(key, convolver);
  return convolver;
}

function noiseBuffer(audio: AudioGraph): AudioBuffer {
  if (audio.noise) return audio.noise;
  const { ctx } = audio;
  const length = Math.max(1, Math.round(ctx.sampleRate * NOISE_SECONDS));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  audio.noise = buffer;
  return buffer;
}

/**
 * Lleva la cuenta de los nodos de un sonido: cuando terminan todas sus fuentes (osciladores y
 * ruido), se desconectan todos para que el recolector los libere.
 */
class Voices {
  private readonly nodes: AudioNode[] = [];
  private pending = 0;

  add<T extends AudioNode>(node: T): T {
    this.nodes.push(node);
    return node;
  }

  source<T extends AudioScheduledSourceNode>(node: T, start: number, stop: number): T {
    this.add(node);
    this.pending += 1;
    node.onended = () => {
      this.pending -= 1;
      if (this.pending === 0) this.release();
    };
    node.start(start);
    node.stop(stop);
    return node;
  }

  release() {
    for (const node of this.nodes) {
      try {
        node.disconnect();
      } catch {
        // Ya estaba desconectado.
      }
    }
    this.nodes.length = 0;
  }

  get empty() {
    return this.pending === 0;
  }
}

/** Una nota: voces del instrumento → envolvente ADSR → filtro → bus del sonido. */
function scheduleNote(
  audio: AudioGraph,
  voices: Voices,
  bus: AudioNode,
  instrument: Instrument,
  note: SoundNote,
  t0: number,
  transpose: number,
) {
  const { ctx } = audio;
  const noteLevel = clamp01(note.gain ?? 1);
  if (noteLevel <= 0 || !Number.isFinite(note.midi)) return;

  const start = t0 + Math.max(0, note.at || 0);
  const dur = Math.max(0.01, note.dur || 0);
  const attack = Math.max(MIN_ATTACK, instrument.attack || 0);
  const decay = Math.max(0.005, instrument.decay || 0);
  const sustain = clamp01(instrument.sustain);
  const release = Math.max(MIN_RELEASE, instrument.release || 0);
  const attackEnd = start + Math.min(attack, dur);
  const releaseStart = Math.max(start + dur, attackEnd);
  // Tras 7,5 constantes de tiempo la envolvente queda en ~0,05 %: se corta sin clic.
  const stopAt = releaseStart + release * 1.5;

  const f0 = frequency(note.midi + transpose);
  const f1 = note.glideTo !== undefined ? frequency(note.glideTo + transpose) : null;
  const setPitch = (param: AudioParam, multiplier: number) => {
    param.setValueAtTime(f0 * multiplier, start);
    if (f1 !== null) param.exponentialRampToValueAtTime(f1 * multiplier, start + dur);
  };

  const detune = instrument.detune && instrument.detune > 0 ? instrument.detune : 0;
  const detunes = detune > 0 ? [-detune, detune] : [0];
  // Dos voces desafinadas suman energía: se compensan para que el chorus no suene más fuerte.
  const level = noteLevel / Math.sqrt(detunes.length);

  // Envolvente ADSR: rampa lineal desde 0 (sin clic), caída exponencial al sostenido y relajación.
  const envelope = voices.add(ctx.createGain());
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(level, attackEnd);
  if (releaseStart > attackEnd) {
    envelope.gain.setTargetAtTime(level * sustain, attackEnd, decay / 3);
  }
  envelope.gain.setTargetAtTime(0, releaseStart, release / 5);

  let output: AudioNode = envelope;
  const { filter } = instrument;
  if (filter) {
    const biquad = voices.add(ctx.createBiquadFilter());
    biquad.type = filter.type;
    biquad.Q.value = Math.max(0.0001, filter.q);
    const base = clamp(filter.freq, 20, 20000);
    const peak = clamp(base + (filter.envAmount ?? 0), 20, 20000);
    biquad.frequency.setValueAtTime(peak, start);
    if (peak !== base) biquad.frequency.setTargetAtTime(base, attackEnd, decay / 3);
    envelope.connect(biquad);
    output = biquad;
  }
  output.connect(bus);

  const isFm = instrument.wave === 'fm';
  const carrierType: OscillatorType = instrument.wave === 'fm' ? 'sine' : instrument.wave;
  const carriers = detunes.map((cents) => {
    const osc = ctx.createOscillator();
    osc.type = carrierType;
    setPitch(osc.frequency, 1);
    if (cents) osc.detune.value = cents;
    osc.connect(envelope);
    return voices.source(osc, start, stopAt);
  });

  // FM: una moduladora sinusoidal mueve la frecuencia de la portadora. Desviación en Hz =
  // índice × frecuencia de la moduladora, y cae a ~0 en `indexDecay` (el golpe de madera o metal).
  if (isFm && instrument.fm) {
    const ratio = instrument.fm.ratio > 0 ? instrument.fm.ratio : 1;
    const deviation = Math.max(0, instrument.fm.index) * f0 * ratio;
    if (deviation > 0) {
      const modulator = ctx.createOscillator();
      modulator.type = 'sine';
      setPitch(modulator.frequency, ratio);
      const depth = voices.add(ctx.createGain());
      const fall = start + Math.max(0.005, instrument.fm.indexDecay);
      depth.gain.setValueAtTime(deviation, start);
      depth.gain.exponentialRampToValueAtTime(deviation * 0.001, fall);
      depth.gain.setValueAtTime(0, fall);
      modulator.connect(depth);
      carriers.forEach((carrier) => depth.connect(carrier.frequency));
      voices.source(modulator, start, Math.min(stopAt, fall + 0.01));
    }
  }

  // Brillo: una voz extra una octava arriba, a menor volumen.
  const shimmer = clamp01(instrument.shimmer);
  if (shimmer > 0) {
    const osc = ctx.createOscillator();
    osc.type = carrierType;
    setPitch(osc.frequency, 2);
    const amount = voices.add(ctx.createGain());
    amount.gain.value = shimmer;
    osc.connect(amount);
    amount.connect(envelope);
    voices.source(osc, start, stopAt);
  }

  // Transiente: un golpe de ruido filtrado (pasa banda cerca de la nota) de unos milisegundos.
  const noise = clamp01(instrument.noise);
  if (noise > 0) {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(audio);
    const band = voices.add(ctx.createBiquadFilter());
    band.type = 'bandpass';
    band.frequency.value = clamp(f0 * 2, 400, 9000);
    band.Q.value = 0.9;
    const hit = voices.add(ctx.createGain());
    hit.gain.setValueAtTime(0, start);
    hit.gain.linearRampToValueAtTime(noteLevel * noise, start + 0.001);
    hit.gain.setTargetAtTime(0, start + 0.001, NOISE_DECAY / 5);
    source.connect(band);
    band.connect(hit);
    hit.connect(bus);
    voices.source(source, start, start + Math.min(NOISE_SECONDS, NOISE_DECAY * 2));
  }
}

/** Programa todas las notas de un diseño a partir de `t0`, con el envío a la reverb del paquete. */
function scheduleDesign(
  audio: AudioGraph,
  design: SoundDesign,
  pack: SoundPack,
  transpose: number,
  t0: number,
) {
  const { ctx, master } = audio;
  const voices = new Voices();
  const bus = voices.add(ctx.createGain());
  bus.gain.value = NOTE_PEAK * clamp01(design.gain);
  bus.connect(master);
  const reverb = clamp01(design.reverb);
  if (reverb > 0) {
    const send = voices.add(ctx.createGain());
    send.gain.value = reverb * REVERB_SEND;
    bus.connect(send);
    send.connect(reverbFor(audio, pack));
  }
  for (const note of design.notes) {
    scheduleNote(audio, voices, bus, design.instrument, note, t0, transpose);
  }
  // Sin notas que suenen no habrá `onended`: se libera ya.
  if (voices.empty) voices.release();
}

/** Lo que suena: el ajuste del laboratorio (solo en desarrollo) o el diseño del paquete. */
function resolveDesign(pack: SoundPack, name: SoundName): SoundDesign | undefined {
  return getLabOverride(pack.id, name) ?? pack.sounds[name];
}

/**
 * Reproduce un sonido del juego con el paquete elegido en Ajustes. No hace nada (sin errores) si
 * los sonidos están apagados, si hay una supresión activa (micrófono o voz), si el navegador no
 * tiene Web Audio o si el mismo sonido acaba de sonar (anti-spam de 80 ms).
 */
export function playSound(name: SoundName, options?: PlayOptions): void {
  try {
    const { enabled, volume, pack: packId } = readSoundPreferences();
    if (!enabled || volume <= 0 || suppressions > 0) return;
    const pack = getPack(packId);
    const design = resolveDesign(pack, name);
    if (!design) return;

    const now = Date.now();
    const last = lastPlayed.get(name);
    if (last !== undefined && now - last < SOUND_DEBOUNCE_MS) return;

    const audio = getGraph();
    if (!audio) return;
    lastPlayed.set(name, now);

    const { ctx } = audio;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    applyVolume(audio, volume);
    const transpose = name === 'correct' ? comboSemitones(options?.combo) : 0;

    if (CELEBRATIONS.has(name)) {
      setTimeout(() => {
        try {
          const start = Math.max(ctx.currentTime + LEAD_IN, busyUntil + CELEBRATION_GAP);
          scheduleDesign(audio, design, pack, transpose, start);
        } catch {
          // Adorno: nunca rompe la app.
        }
      }, 0);
      return;
    }

    const start = ctx.currentTime + LEAD_IN;
    busyUntil = Math.max(busyUntil, start + designLength(design));
    scheduleDesign(audio, design, pack, transpose, start);
  } catch {
    // El sonido es un adorno: nunca debe romper la app.
  }
}

/**
 * Hace sonar un diseño ya, con la reverberación del paquete indicado (laboratorio y Ajustes).
 * Ignora el interruptor, las supresiones y el anti-spam; usa el volumen elegido (o el de por
 * defecto si está a 0). `combo` sube el tono como en `correct`.
 */
export function previewDesign(design: SoundDesign, pack: SoundPackId, options?: PlayOptions): void {
  try {
    const audio = getGraph();
    if (!audio) return;
    const { ctx } = audio;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    const { volume } = readSoundPreferences();
    applyVolume(audio, volume > 0 ? volume : DEFAULT_SOUND_PREFERENCES.volume);
    scheduleDesign(
      audio,
      design,
      getPack(pack),
      comboSemitones(options?.combo),
      ctx.currentTime + LEAD_IN,
    );
  } catch {
    // Adorno: nunca rompe la app.
  }
}

/**
 * Silencia los sonidos (p. ej. mientras el micrófono escucha o habla la voz sintética). Devuelve la
 * función para liberar; con varias supresiones a la vez, suena de nuevo cuando se liberan todas.
 * Liberar dos veces no cuenta doble.
 */
export function suppressSounds(): () => void {
  suppressions += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    suppressions = Math.max(0, suppressions - 1);
  };
}

/** Solo para pruebas: olvida el AudioContext, las supresiones y el anti-spam. */
export function resetSoundEngineForTests(): void {
  graph = null;
  suppressions = 0;
  busyUntil = 0;
  lastPlayed.clear();
}
