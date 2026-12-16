import { act, renderHook } from '@testing-library/react';
import { env } from '@/shared/config/env';
import { comboSemitones, resetSoundEngineForTests, SOUND_DEBOUNCE_MS } from './engine';
import {
  DEFAULT_SOUND_PACK,
  getLabOverride,
  getPack,
  playSound,
  previewDesign,
  setLabOverride,
  SOUND_PACKS,
  suppressSounds,
  useSound,
  useSoundPreferences,
} from './index';
import { SOUND_LAB_KEY } from './lab-overrides';
import {
  DEFAULT_SOUND_PREFERENCES,
  readSoundPreferences,
  SOUND_PACK_IDS,
  SOUND_PREFERENCES_KEY,
  writeSoundPreferences,
} from './preferences';
import type { SoundDesign, SoundName } from './types';

/** AudioContext falso: guarda cada nodo creado y a qué se conecta. */
class FakeAudioParam {
  value = 0;
  setValueAtTime = jest.fn<void, [value: number, time: number]>((value) => {
    this.value = value;
  });
  exponentialRampToValueAtTime = jest.fn<void, [value: number, time: number]>();
  linearRampToValueAtTime = jest.fn<void, [value: number, time: number]>();
  setTargetAtTime = jest.fn<void, [target: number, start: number, timeConstant: number]>();
}

class FakeNode {
  connect = jest.fn();
  disconnect = jest.fn();
}

class FakeSource extends FakeNode {
  start = jest.fn();
  stop = jest.fn();
  onended: (() => void) | null = null;
}

class FakeOscillator extends FakeSource {
  type = 'sine';
  frequency = new FakeAudioParam();
  detune = new FakeAudioParam();
}

class FakeBufferSource extends FakeSource {
  buffer: FakeBuffer | null = null;
}

class FakeGain extends FakeNode {
  gain = new FakeAudioParam();
}

class FakeBiquad extends FakeNode {
  type = 'lowpass';
  frequency = new FakeAudioParam();
  Q = new FakeAudioParam();
}

class FakeCompressor extends FakeNode {
  threshold = new FakeAudioParam();
  knee = new FakeAudioParam();
  ratio = new FakeAudioParam();
  attack = new FakeAudioParam();
  release = new FakeAudioParam();
}

class FakeConvolver extends FakeNode {
  buffer: FakeBuffer | null = null;
}

class FakeBuffer {
  readonly numberOfChannels: number;
  readonly length: number;
  private readonly channels: Float32Array[];
  constructor(numberOfChannels: number, length: number) {
    this.numberOfChannels = numberOfChannels;
    this.length = length;
    this.channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }
  getChannelData(channel: number) {
    return this.channels[channel];
  }
}

const created: FakeAudioContext[] = [];

function push<T>(list: T[], item: T): T {
  list.push(item);
  return item;
}

class FakeAudioContext {
  state: AudioContextState = 'suspended';
  currentTime = 0;
  // Frecuencia de muestreo baja: los impulsos de reverberación se generan rápido en las pruebas.
  sampleRate = 4000;
  destination = new FakeNode();
  oscillators: FakeOscillator[] = [];
  gains: FakeGain[] = [];
  filters: FakeBiquad[] = [];
  compressors: FakeCompressor[] = [];
  convolvers: FakeConvolver[] = [];
  buffers: FakeBuffer[] = [];
  bufferSources: FakeBufferSource[] = [];
  resume = jest.fn(() => {
    this.state = 'running';
    return Promise.resolve();
  });
  constructor() {
    created.push(this);
  }
  createOscillator() {
    return push(this.oscillators, new FakeOscillator());
  }
  createGain() {
    return push(this.gains, new FakeGain());
  }
  createBiquadFilter() {
    return push(this.filters, new FakeBiquad());
  }
  createDynamicsCompressor() {
    return push(this.compressors, new FakeCompressor());
  }
  createConvolver() {
    return push(this.convolvers, new FakeConvolver());
  }
  createBuffer(channels: number, length: number) {
    return push(this.buffers, new FakeBuffer(channels, length));
  }
  createBufferSource() {
    return push(this.bufferSources, new FakeBufferSource());
  }
  /** Todas las fuentes creadas (osciladores y ruido), en orden. */
  get sources(): FakeSource[] {
    return [...this.oscillators, ...this.bufferSources];
  }
}

function installAudio() {
  Object.defineProperty(window, 'AudioContext', {
    configurable: true,
    writable: true,
    value: FakeAudioContext,
  });
}

function uninstallAudio() {
  delete (window as { AudioContext?: unknown }).AudioContext;
}

const startOf = (source: FakeSource) => (source.start.mock.calls as number[][])[0][0];
const stopOf = (source: FakeSource) => (source.stop.mock.calls as number[][])[0][0];
const connectedTo = (node: FakeNode, target: unknown) =>
  node.connect.mock.calls.some(([to]) => to === target);
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Diseño mínimo para las pruebas: una nota La4 (440 Hz) de seno. */
const SIMPLE: SoundDesign = {
  instrument: { wave: 'sine', attack: 0.01, decay: 0.05, sustain: 0.5, release: 0.05 },
  notes: [{ midi: 69, at: 0, dur: 0.1 }],
  gain: 0.8,
  reverb: 0,
};

const SOUND_NAMES: SoundName[] = [
  'correct',
  'incorrect',
  'complete',
  'perfect',
  'achievement',
  'levelUp',
  'lifeLost',
  'gameOver',
];

let now = 1_000_000;

beforeEach(() => {
  localStorage.clear();
  resetSoundEngineForTests();
  created.length = 0;
  now += 10_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
});

afterEach(() => {
  uninstallAudio();
  env.isDev = false;
});

describe('preferencias de sonido', () => {
  it('por defecto: encendidos, volumen 0,6 y paquete zen', () => {
    expect(readSoundPreferences()).toEqual({ enabled: true, volume: 0.6, pack: 'zen' });
  });

  it('guarda cambios en localStorage, acota el volumen a 0..1 y valida el paquete', () => {
    writeSoundPreferences({ enabled: false });
    writeSoundPreferences({ volume: 0.3 });
    writeSoundPreferences({ pack: 'clasico' });
    expect(JSON.parse(localStorage.getItem(SOUND_PREFERENCES_KEY)!)).toEqual({
      enabled: false,
      volume: 0.3,
      pack: 'clasico',
    });

    expect(writeSoundPreferences({ volume: 5 }).volume).toBe(1);
    expect(writeSoundPreferences({ volume: -2 }).volume).toBe(0);
    expect(writeSoundPreferences({ pack: 'rock' as never }).pack).toBe('zen');
  });

  it('descarta valores corruptos o inválidos', () => {
    localStorage.setItem(SOUND_PREFERENCES_KEY, '{no es json');
    expect(readSoundPreferences()).toEqual(DEFAULT_SOUND_PREFERENCES);

    localStorage.setItem(
      SOUND_PREFERENCES_KEY,
      JSON.stringify({ enabled: 'sí', volume: 'x', pack: 'desconocido' }),
    );
    expect(readSoundPreferences()).toEqual(DEFAULT_SOUND_PREFERENCES);

    // Preferencias de la v1 (sin paquete): se conservan y el paquete es el de por defecto.
    localStorage.setItem(SOUND_PREFERENCES_KEY, JSON.stringify({ enabled: false, volume: 3 }));
    expect(readSoundPreferences()).toEqual({ enabled: false, volume: 1, pack: 'zen' });
  });

  it('un paquete que ya no existe (p. ej. marimba) vuelve a zen sin perder lo demás', () => {
    localStorage.setItem(
      SOUND_PREFERENCES_KEY,
      JSON.stringify({ enabled: false, volume: 0.4, pack: 'marimba' }),
    );
    expect(readSoundPreferences()).toEqual({ enabled: false, volume: 0.4, pack: 'zen' });
    expect(writeSoundPreferences({ pack: 'burbujas' as never }).pack).toBe('zen');
  });

  it('el hook se actualiza en todos los que lo usan', () => {
    const first = renderHook(() => useSoundPreferences());
    const second = renderHook(() => useSoundPreferences());

    act(() => first.result.current.setVolume(0.25));
    act(() => first.result.current.setEnabled(false));
    act(() => first.result.current.setPack('clasico'));

    expect(second.result.current.enabled).toBe(false);
    expect(second.result.current.volume).toBe(0.25);
    expect(second.result.current.pack).toBe('clasico');
  });
});

describe('paquetes', () => {
  it('solo hay Zen (por defecto) y Clásico, en ese orden', () => {
    expect(SOUND_PACKS.map((pack) => pack.id)).toEqual(['zen', 'clasico']);
    expect(SOUND_PACK_IDS).toEqual(['zen', 'clasico']);
    expect(DEFAULT_SOUND_PACK).toBe('zen');
  });

  it('están registrados todos los paquetes elegibles, cada uno con sus 8 sonidos', () => {
    expect(SOUND_PACKS.map((pack) => pack.id).sort()).toEqual([...SOUND_PACK_IDS].sort());
    SOUND_PACKS.forEach((pack) => {
      expect(Object.keys(pack.sounds).sort()).toEqual([...SOUND_NAMES].sort());
      expect(pack.name).toBeTruthy();
      expect(pack.description).toBeTruthy();
    });
  });

  it('getPack devuelve el paquete pedido o, si no existe, zen', () => {
    expect(getPack('zen').id).toBe('zen');
    expect(getPack('clasico').id).toBe('clasico');
    expect(getPack('marimba').id).toBe('zen');
    expect(getPack('no-existe').id).toBe('zen');
    expect(getPack(undefined).id).toBe('zen');
  });
});

describe('motor de sonido', () => {
  it('sin AudioContext no hace nada ni lanza errores', () => {
    uninstallAudio();
    expect(() => playSound('correct')).not.toThrow();
    expect(() => playSound('gameOver', { combo: 3 })).not.toThrow();
    expect(() => previewDesign(SIMPLE, 'zen')).not.toThrow();
  });

  it('crea un solo AudioContext perezoso con master → compresor → salida', () => {
    installAudio();
    expect(created).toHaveLength(0);

    playSound('correct');
    expect(created).toHaveLength(1);
    const ctx = created[0];
    expect(ctx.resume).toHaveBeenCalled();
    expect(ctx.oscillators.length).toBeGreaterThan(0);
    ctx.sources.forEach((source) => {
      expect(source.start).toHaveBeenCalled();
      expect(source.stop).toHaveBeenCalled();
    });
    // El volumen general va al GainNode maestro (el primero que se crea), que pasa por el compresor.
    const [master] = ctx.gains;
    expect(master.gain.setValueAtTime).toHaveBeenCalledWith(0.6, 0);
    expect(ctx.compressors).toHaveLength(1);
    expect(connectedTo(master, ctx.compressors[0])).toBe(true);
    expect(connectedTo(ctx.compressors[0], ctx.destination)).toBe(true);

    now += SOUND_DEBOUNCE_MS;
    playSound('incorrect');
    expect(created).toHaveLength(1);
    expect(ctx.compressors).toHaveLength(1);
  });

  it('todos los sonidos de todos los paquetes suenan', () => {
    // `Date` real (simulado arriba): el anti-spam depende de `now`.
    jest.useFakeTimers({ doNotFake: ['Date'] });
    try {
      installAudio();
      SOUND_PACKS.forEach((pack) => {
        writeSoundPreferences({ pack: pack.id });
        SOUND_NAMES.forEach((name) => {
          const before = created[0]?.oscillators.length ?? 0;
          now += SOUND_DEBOUNCE_MS;
          playSound(name);
          // Logro y nivel se programan un tick después (ver CELEBRATIONS en engine.ts).
          jest.runAllTimers();
          expect(created[0].oscillators.length).toBeGreaterThan(before);
        });
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('usa el paquete elegido en Ajustes', () => {
    installAudio();
    const lowest = (id: 'clasico' | 'zen') =>
      hz(Math.min(...getPack(id).sounds.incorrect.notes.map((note) => note.midi)));
    const carrierFreqs = (oscs: FakeOscillator[], wave: string) =>
      oscs.filter((osc) => osc.type === wave).map((osc) => osc.frequency.value);

    writeSoundPreferences({ pack: 'clasico' });
    playSound('incorrect');
    const ctx = created[0];
    const clasicoWave = getPack('clasico').sounds.incorrect.instrument.wave;
    expect(Math.min(...carrierFreqs(ctx.oscillators, clasicoWave))).toBeCloseTo(lowest('clasico'));

    writeSoundPreferences({ pack: 'zen' });
    now += SOUND_DEBOUNCE_MS;
    const before = ctx.oscillators.length;
    playSound('incorrect');
    const zenWave = getPack('zen').sounds.incorrect.instrument.wave;
    const wave = zenWave === 'fm' ? 'sine' : zenWave;
    const zenFreqs = carrierFreqs(ctx.oscillators.slice(before), wave);
    expect(zenFreqs.length).toBeGreaterThan(0);
    expect(Math.min(...zenFreqs)).toBeCloseTo(lowest('zen'));
  });

  it('logro y nivel no suenan encima: esperan a que termine el acierto o el final', () => {
    jest.useFakeTimers();
    try {
      installAudio();
      // Llegan en el mismo tick y en este orden (el logro se pide primero).
      playSound('achievement');
      playSound('complete');
      const ctx = created[0];
      const complete = getPack('zen').sounds.complete;
      const completeEnd = Math.max(...complete.notes.map((n) => n.at + n.dur));
      const before = ctx.oscillators.length;
      expect(before).toBeGreaterThan(0);

      jest.runAllTimers();
      const celebration = ctx.oscillators.slice(before);
      expect(celebration.length).toBeGreaterThan(0);
      expect(Math.min(...celebration.map(startOf))).toBeGreaterThanOrEqual(completeEnd);
    } finally {
      jest.useRealTimers();
    }
  });

  it('no suena si está apagado o con volumen 0', () => {
    installAudio();
    writeSoundPreferences({ enabled: false });
    playSound('correct');
    writeSoundPreferences({ enabled: true, volume: 0 });
    playSound('complete');
    expect(created).toHaveLength(0);
  });

  it('no suena mientras haya alguna supresión activa (contador)', () => {
    installAudio();
    const releaseMic = suppressSounds();
    const releaseVoice = suppressSounds();

    playSound('correct');
    releaseMic();
    releaseMic(); // liberar dos veces no cuenta doble
    playSound('correct');
    expect(created).toHaveLength(0);

    releaseVoice();
    playSound('correct');
    expect(created).toHaveLength(1);
  });

  it('ignora el mismo sonido repetido en menos de 80 ms, pero no otros', () => {
    installAudio();
    playSound('correct');
    const ctx = created[0];
    const afterFirst = ctx.oscillators.length;

    now += SOUND_DEBOUNCE_MS - 1;
    playSound('correct');
    expect(ctx.oscillators.length).toBe(afterFirst);

    playSound('incorrect');
    const afterOther = ctx.oscillators.length;
    expect(afterOther).toBeGreaterThan(afterFirst);

    now += 1;
    playSound('correct');
    expect(ctx.oscillators.length).toBeGreaterThan(afterOther);
  });

  it("'correct' sube de tono con el combo, con tope en 8", () => {
    expect(comboSemitones(undefined)).toBe(0);
    expect(comboSemitones(1)).toBe(0);
    expect(comboSemitones(2)).toBe(2);
    expect(comboSemitones(8)).toBe(12);
    expect(comboSemitones(50)).toBe(12);

    installAudio();
    playSound('correct');
    const first = created[0].oscillators[0].frequency.value;
    now += SOUND_DEBOUNCE_MS;
    const before = created[0].oscillators.length;
    playSound('correct', { combo: 8 });
    const octaveUp = created[0].oscillators[before].frequency.value;
    expect(octaveUp).toBeCloseTo(first * 2);
  });

  it('las envolventes arrancan y terminan en 0 (sin clics)', () => {
    installAudio();
    previewDesign(SIMPLE, 'clasico');
    const ctx = created[0];
    const [osc] = ctx.oscillators;
    const envelope = ctx.gains.find((gain) => connectedTo(osc, gain))!;
    const start = startOf(osc);
    expect(envelope.gain.setValueAtTime).toHaveBeenCalledWith(0, start);
    expect(envelope.gain.linearRampToValueAtTime).toHaveBeenCalledWith(1, start + 0.01);
    // Relajación tras la duración de la nota; el oscilador se para cuando ya es inaudible.
    const [target, at] = envelope.gain.setTargetAtTime.mock.calls.at(-1)!;
    expect(target).toBe(0);
    expect(at).toBeCloseTo(start + 0.1);
    expect(stopOf(osc)).toBeGreaterThan(start + 0.1 + 0.05);
  });

  it('FM: la moduladora va a la frecuencia de la portadora con índice que cae a 0', () => {
    installAudio();
    const design: SoundDesign = {
      ...SIMPLE,
      instrument: {
        ...SIMPLE.instrument,
        wave: 'fm',
        fm: { ratio: 4, index: 2, indexDecay: 0.1 },
      },
    };
    previewDesign(design, 'zen');
    const ctx = created[0];
    const [carrier, modulator] = ctx.oscillators;
    expect(carrier.type).toBe('sine');
    expect(carrier.frequency.value).toBeCloseTo(440);
    expect(modulator.frequency.value).toBeCloseTo(440 * 4);

    const depth = ctx.gains.find((gain) => connectedTo(modulator, gain))!;
    expect(connectedTo(depth, carrier.frequency)).toBe(true);
    const start = startOf(carrier);
    // Desviación en Hz = índice × frecuencia de la moduladora; a `indexDecay` queda en 0.
    expect(depth.gain.setValueAtTime.mock.calls[0][0]).toBeCloseTo(2 * 440 * 4);
    const [last, at] = depth.gain.setValueAtTime.mock.calls.at(-1)!;
    expect(last).toBe(0);
    expect(at).toBeCloseTo(start + 0.1);
  });

  it('detune, shimmer, filtro con envolvente y ruido crean sus voces', () => {
    installAudio();
    const design: SoundDesign = {
      ...SIMPLE,
      instrument: {
        ...SIMPLE.instrument,
        wave: 'triangle',
        detune: 8,
        shimmer: 0.3,
        noise: 0.5,
        filter: { type: 'lowpass', freq: 1000, q: 1, envAmount: 2000 },
      },
    };
    previewDesign(design, 'clasico');
    const ctx = created[0];
    // Dos voces desafinadas ±8 cents y una octava arriba.
    expect(ctx.oscillators).toHaveLength(3);
    expect(ctx.oscillators.map((osc) => osc.detune.value)).toEqual([-8, 8, 0]);
    expect(ctx.oscillators[2].frequency.value).toBeCloseTo(880);

    const lowpass = ctx.filters.find((filter) => filter.type === 'lowpass')!;
    expect(lowpass.frequency.setValueAtTime.mock.calls[0][0]).toBe(3000);
    expect(lowpass.frequency.setTargetAtTime.mock.calls[0][0]).toBe(1000);

    // Ruido: buffer corto, filtrado y con envolvente rapidísima.
    expect(ctx.bufferSources).toHaveLength(1);
    const [noise] = ctx.bufferSources;
    expect(noise.buffer).not.toBeNull();
    expect(ctx.filters.some((filter) => filter.type === 'bandpass')).toBe(true);
    expect(stopOf(noise) - startOf(noise)).toBeLessThanOrEqual(0.1);

    // El buffer de ruido se genera una vez y se comparte.
    previewDesign(design, 'clasico');
    expect(ctx.bufferSources[1].buffer).toBe(noise.buffer);
  });

  it('la reverberación del paquete se genera una vez y se reutiliza', () => {
    installAudio();
    const wet: SoundDesign = { ...SIMPLE, reverb: 0.5 };
    previewDesign(wet, 'clasico');
    previewDesign(wet, 'clasico');
    const ctx = created[0];
    expect(ctx.convolvers).toHaveLength(1);
    const [convolver] = ctx.convolvers;
    const { seconds } = getPack('clasico').reverb;
    expect(convolver.buffer?.numberOfChannels).toBe(2);
    expect(convolver.buffer?.length).toBe(Math.round(ctx.sampleRate * seconds));
    expect(connectedTo(convolver, ctx.gains[0])).toBe(true);

    previewDesign(wet, 'zen');
    expect(ctx.convolvers).toHaveLength(2);
    // Sin envío no se crea reverberación.
    previewDesign(SIMPLE, 'clasico');
    expect(ctx.convolvers).toHaveLength(2);
  });

  it('desconecta los nodos de un sonido cuando terminan todas sus fuentes', () => {
    installAudio();
    previewDesign({ ...SIMPLE, reverb: 0.4 }, 'zen');
    const ctx = created[0];
    const [master, ...soundGains] = ctx.gains;
    const { sources } = ctx;
    expect(sources.length).toBeGreaterThan(0);
    sources.slice(0, -1).forEach((source) => source.onended?.());
    expect(soundGains.some((gain) => gain.disconnect.mock.calls.length > 0)).toBe(false);

    sources.at(-1)?.onended?.();
    soundGains.forEach((gain) => expect(gain.disconnect).toHaveBeenCalled());
    sources.forEach((source) => expect(source.disconnect).toHaveBeenCalled());
    // El master y la reverberación del paquete siguen vivos.
    expect(master.disconnect).not.toHaveBeenCalled();
    expect(ctx.convolvers[0].disconnect).not.toHaveBeenCalled();
  });

  it('previewDesign suena aunque estén apagados o suprimidos, y sin anti-spam', () => {
    installAudio();
    writeSoundPreferences({ enabled: false, volume: 0 });
    const release = suppressSounds();
    previewDesign(SIMPLE, 'zen');
    previewDesign(SIMPLE, 'zen');
    const ctx = created[0];
    expect(ctx.oscillators).toHaveLength(2);
    // Con volumen 0 usa el de por defecto para que se oiga.
    expect(ctx.gains[0].gain.setValueAtTime).toHaveBeenCalledWith(0.6, 0);
    release();
  });

  it('useSound devuelve una función estable', () => {
    const { result, rerender } = renderHook(() => useSound());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});

describe('ajustes del laboratorio', () => {
  const custom: SoundDesign = { ...SIMPLE, notes: [{ midi: 81, at: 0, dur: 0.1 }] };

  it('en producción se ignoran: ni se guardan ni se usan', () => {
    setLabOverride('zen', 'correct', custom);
    expect(localStorage.getItem(SOUND_LAB_KEY)).toBeNull();

    localStorage.setItem(SOUND_LAB_KEY, JSON.stringify({ zen: { correct: custom } }));
    expect(getLabOverride('zen', 'correct')).toBeNull();

    installAudio();
    playSound('correct');
    const ctx = created[0];
    expect(ctx.oscillators.length).toBeGreaterThan(0);
    expect(ctx.oscillators[0].frequency.value).not.toBeCloseTo(880);
  });

  it('en desarrollo playSound usa el ajuste local; al restablecerlo vuelve el del paquete', () => {
    env.isDev = true;
    setLabOverride('zen', 'correct', custom);
    expect(getLabOverride('zen', 'correct')).toEqual(custom);
    expect(getLabOverride('clasico', 'correct')).toBeNull();

    installAudio();
    playSound('correct');
    const ctx = created[0];
    expect(ctx.oscillators).toHaveLength(1);
    expect(ctx.oscillators[0].frequency.value).toBeCloseTo(880);

    setLabOverride('zen', 'correct', null);
    expect(getLabOverride('zen', 'correct')).toBeNull();
    expect(localStorage.getItem(SOUND_LAB_KEY)).toBeNull();
    now += SOUND_DEBOUNCE_MS;
    const before = ctx.oscillators.length;
    playSound('correct');
    expect(ctx.oscillators[before].frequency.value).not.toBeCloseTo(880);
  });

  it('descarta ajustes corruptos', () => {
    env.isDev = true;
    localStorage.setItem(SOUND_LAB_KEY, '{roto');
    expect(getLabOverride('zen', 'correct')).toBeNull();
    localStorage.setItem(SOUND_LAB_KEY, JSON.stringify({ zen: { correct: { notes: 3 } } }));
    expect(getLabOverride('zen', 'correct')).toBeNull();
  });
});
