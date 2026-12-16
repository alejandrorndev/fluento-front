import type { Instrument, SoundPack } from '../types';

/**
 * Zen en La mayor (tónica A4 = 69), casi siempre sobre la pentatónica (A B C# E F#) para que nada
 * choque. Seno con ataque lento, un chorus muy leve, lowpass bajo y reverberación generosa; los
 * volúmenes van bajos a propósito: acompaña sin interrumpir.
 */
const PAD: Instrument = {
  wave: 'sine',
  attack: 0.04,
  decay: 0.5,
  sustain: 0.35,
  release: 0.25,
  filter: { type: 'lowpass', freq: 1600, q: 0.5 },
  detune: 4,
};

/** Cuenco: triángulo filtrado con un poco de octava, para las celebraciones. */
const BOWL: Instrument = {
  wave: 'triangle',
  attack: 0.03,
  decay: 0.8,
  sustain: 0.2,
  release: 0.35,
  filter: { type: 'lowpass', freq: 1400, q: 0.6, envAmount: 600 },
  shimmer: 0.12,
};

export const zen: SoundPack = {
  id: 'zen',
  name: 'Zen',
  emoji: '🍃',
  description: 'Tonos suaves y aireados para estudiar en calma, como respirar hondo.',
  reverb: { seconds: 2.2, decay: 2.5 },
  sounds: {
    // Cuarta ascendente E5 → A5 (dominante a tónica), con ataque suave: un "sí" tranquilo.
    correct: {
      instrument: PAD,
      notes: [
        { midi: 76, at: 0, dur: 0.2, gain: 0.7 },
        { midi: 81, at: 0.12, dur: 0.32, gain: 0.8 },
      ],
      gain: 0.5,
      reverb: 0.35,
    },
    // Cuarta descendente B4 → F#4, muy bajita y sin tensión: "casi, prueba otra vez".
    incorrect: {
      instrument: PAD,
      notes: [
        { midi: 71, at: 0, dur: 0.2, gain: 0.6 },
        { midi: 66, at: 0.16, dur: 0.3, gain: 0.55 },
      ],
      gain: 0.35,
      reverb: 0.3,
    },
    // B-E-G# (dominante) que se abre en el acorde de La: cierre sereno de la lección.
    complete: {
      instrument: PAD,
      notes: [
        { midi: 71, at: 0, dur: 0.2, gain: 0.6 },
        { midi: 76, at: 0.12, dur: 0.2, gain: 0.6 },
        { midi: 80, at: 0.24, dur: 0.14, gain: 0.6 },
        { midi: 69, at: 0.38, dur: 0.6, gain: 0.4 },
        { midi: 73, at: 0.38, dur: 0.6, gain: 0.35 },
        { midi: 76, at: 0.38, dur: 0.6, gain: 0.35 },
        { midi: 81, at: 0.38, dur: 0.6, gain: 0.3 },
      ],
      gain: 0.5,
      reverb: 0.4,
    },
    // Arpegio de La que sube despacio, acorde con bajo y dos destellos lejanos (E6, A6).
    perfect: {
      instrument: BOWL,
      notes: [
        { midi: 69, at: 0, dur: 0.18, gain: 0.55 },
        { midi: 73, at: 0.09, dur: 0.18, gain: 0.55 },
        { midi: 76, at: 0.18, dur: 0.18, gain: 0.55 },
        { midi: 81, at: 0.27, dur: 0.18, gain: 0.58 },
        { midi: 85, at: 0.36, dur: 0.12, gain: 0.55 },
        { midi: 57, at: 0.48, dur: 0.95, gain: 0.32 },
        { midi: 64, at: 0.48, dur: 0.95, gain: 0.28 },
        { midi: 69, at: 0.48, dur: 0.95, gain: 0.3 },
        { midi: 73, at: 0.48, dur: 0.95, gain: 0.26 },
        { midi: 88, at: 0.7, dur: 0.3, gain: 0.16 },
        { midi: 93, at: 0.84, dur: 0.55, gain: 0.14 },
      ],
      gain: 0.5,
      reverb: 0.5,
    },
    // Golpe de cuenco (A4 + E5 resonando) y encima una frase A5-C#6-E6 que flota: logro en calma.
    achievement: {
      instrument: BOWL,
      notes: [
        { midi: 69, at: 0, dur: 1.05, gain: 0.4 },
        { midi: 76, at: 0, dur: 1.05, gain: 0.32 },
        { midi: 81, at: 0.22, dur: 0.2, gain: 0.45 },
        { midi: 85, at: 0.42, dur: 0.2, gain: 0.45 },
        { midi: 88, at: 0.62, dur: 0.45, gain: 0.4 },
      ],
      gain: 0.52,
      reverb: 0.5,
    },
    // La pentatónica sube paso a paso (A B C# E F# A) y reposa en el acorde de La.
    levelUp: {
      instrument: PAD,
      notes: [
        { midi: 69, at: 0, dur: 0.14, gain: 0.5 },
        { midi: 71, at: 0.08, dur: 0.14, gain: 0.52 },
        { midi: 73, at: 0.16, dur: 0.14, gain: 0.54 },
        { midi: 76, at: 0.24, dur: 0.14, gain: 0.56 },
        { midi: 78, at: 0.32, dur: 0.1, gain: 0.58 },
        { midi: 81, at: 0.42, dur: 0.75, gain: 0.42 },
        { midi: 76, at: 0.42, dur: 0.75, gain: 0.32 },
        { midi: 69, at: 0.42, dur: 0.75, gain: 0.32 },
      ],
      gain: 0.5,
      reverb: 0.45,
    },
    // Cuarta que baja (E5 → B4) en un suspiro corto y suave.
    lifeLost: {
      instrument: PAD,
      notes: [
        { midi: 76, at: 0, dur: 0.16, gain: 0.6 },
        { midi: 71, at: 0.12, dur: 0.3, gain: 0.55 },
      ],
      gain: 0.38,
      reverb: 0.3,
    },
    // C#-B-A que desciende, Re menor (iv) y reposo en La mayor: se acaba, pero en paz.
    gameOver: {
      instrument: PAD,
      notes: [
        { midi: 73, at: 0, dur: 0.26, gain: 0.55 },
        { midi: 71, at: 0.24, dur: 0.26, gain: 0.55 },
        { midi: 69, at: 0.48, dur: 0.28, gain: 0.55 },
        { midi: 62, at: 0.76, dur: 0.3, gain: 0.36 },
        { midi: 65, at: 0.76, dur: 0.3, gain: 0.32 },
        { midi: 69, at: 0.76, dur: 0.3, gain: 0.32 },
        { midi: 57, at: 1.06, dur: 0.38, gain: 0.36 },
        { midi: 61, at: 1.06, dur: 0.38, gain: 0.32 },
        { midi: 64, at: 1.06, dur: 0.38, gain: 0.32 },
        { midi: 69, at: 1.06, dur: 0.38, gain: 0.28 },
      ],
      gain: 0.45,
      reverb: 0.4,
    },
  },
};
