export type SoundName =
  | 'correct'
  | 'incorrect'
  | 'complete'
  | 'perfect'
  | 'achievement'
  | 'levelUp'
  | 'lifeLost'
  | 'gameOver';
export type SoundPackId = 'zen' | 'clasico';

export interface SoundNote {
  midi: number; // 60 = C4
  at: number; // segundos desde el inicio del sonido
  dur: number; // segundos
  gain?: number; // 0..1, multiplicador por nota (defecto 1)
  glideTo?: number; // midi destino (deslizamiento exponencial durante dur)
}

export interface Instrument {
  wave: 'sine' | 'triangle' | 'square' | 'sawtooth' | 'fm';
  fm?: { ratio: number; index: number; indexDecay: number }; // solo wave 'fm': moduladora = portadora*ratio; índice cae a 0 en indexDecay s (timbres de campana)
  attack: number;
  decay: number;
  sustain: number;
  release: number; // segundos / nivel 0..1 (ADSR; release tras dur)
  filter?: {
    type: 'lowpass' | 'highpass' | 'bandpass';
    freq: number;
    q: number;
    envAmount?: number;
  }; // envAmount: Hz extra al ataque que cae a freq
  detune?: number; // cents: si >0, dos voces ±detune (chorus)
  shimmer?: number; // 0..1: voz extra una octava arriba
  noise?: number; // 0..1: golpe de ruido corto al inicio (transiente, "pop"/"tok")
}

export interface SoundDesign {
  instrument: Instrument;
  notes: SoundNote[];
  gain: number; // 0..1 volumen del sonido
  reverb: number; // 0..1 envío a la reverberación del paquete
}

export interface SoundPack {
  id: SoundPackId;
  name: string; // "Zen"
  emoji: string; // "🍃"
  description: string; // una línea, en español, tono cercano
  reverb: { seconds: number; decay: number }; // impulso generado (ruido con caída exponencial)
  sounds: Record<SoundName, SoundDesign>;
}
