import type { Instrument, SoundPack } from '../types';

/**
 * Los sonidos de la primera versión, pasados al formato de paquetes para poder compararlos.
 * Timbre: triángulo suave (o seno en los avisos), ataque corto y caída natural, sin reverberación.
 */
const bright: Instrument = {
  wave: 'triangle',
  attack: 0.008,
  decay: 0.08,
  sustain: 0.4,
  release: 0.1,
  filter: { type: 'lowpass', freq: 5000, q: 0.5 },
};

const soft: Instrument = { ...bright, wave: 'sine', filter: undefined };

export const clasico: SoundPack = {
  id: 'clasico',
  name: 'Clásico',
  emoji: '🎵',
  description: 'Los sonidos de siempre: sencillos y claros.',
  reverb: { seconds: 1.2, decay: 3 },
  sounds: {
    // "Ding" alegre: Mi5 → Si5 (quinta justa ascendente).
    correct: {
      instrument: { ...bright, shimmer: 0.18 },
      notes: [
        { midi: 76, at: 0, dur: 0.12 },
        { midi: 83, at: 0.08, dur: 0.22 },
      ],
      gain: 0.9,
      reverb: 0,
    },
    // "Bonk" suave y grave: La3 → Fa3 con un leve deslizamiento hacia abajo.
    incorrect: {
      instrument: soft,
      notes: [
        { midi: 57, at: 0, dur: 0.14, glideTo: 56 },
        { midi: 53, at: 0.12, dur: 0.26, glideTo: 52, gain: 0.9 },
      ],
      gain: 0.75,
      reverb: 0,
    },
    // Fanfarria corta: arpegio Do5 Mi5 Sol5 y acorde final de Do mayor.
    complete: {
      instrument: { ...bright, shimmer: 0.15 },
      notes: [
        { midi: 72, at: 0, dur: 0.14 },
        { midi: 76, at: 0.1, dur: 0.14 },
        { midi: 79, at: 0.2, dur: 0.16 },
        { midi: 84, at: 0.32, dur: 0.6 },
        { midi: 76, at: 0.32, dur: 0.6, gain: 0.45 },
        { midi: 72, at: 0.32, dur: 0.6, gain: 0.45 },
      ],
      gain: 0.8,
      reverb: 0,
    },
    // Fanfarria brillante: arpegio de dos octavas, acorde sostenido y dos destellos agudos.
    perfect: {
      instrument: { ...bright, shimmer: 0.25 },
      notes: [
        { midi: 72, at: 0, dur: 0.12 },
        { midi: 76, at: 0.08, dur: 0.12 },
        { midi: 79, at: 0.16, dur: 0.12 },
        { midi: 84, at: 0.24, dur: 0.14 },
        { midi: 88, at: 0.32, dur: 0.16 },
        { midi: 84, at: 0.46, dur: 0.9 },
        { midi: 79, at: 0.46, dur: 0.9, gain: 0.45 },
        { midi: 76, at: 0.46, dur: 0.9, gain: 0.45 },
        { midi: 72, at: 0.46, dur: 0.9, gain: 0.4 },
        { midi: 91, at: 0.72, dur: 0.3, gain: 0.35 },
        { midi: 96, at: 0.86, dur: 0.45, gain: 0.3 },
      ],
      gain: 0.8,
      reverb: 0,
    },
    // Logro: arpegio "mágico" lidio Do5 Mi5 Fa#5 Si5 Mi6 y una campanita aguda.
    achievement: {
      instrument: { ...bright, shimmer: 0.3 },
      notes: [
        { midi: 72, at: 0, dur: 0.1 },
        { midi: 76, at: 0.06, dur: 0.1 },
        { midi: 78, at: 0.12, dur: 0.1 },
        { midi: 83, at: 0.18, dur: 0.18 },
        { midi: 88, at: 0.26, dur: 0.55 },
        { midi: 83, at: 0.26, dur: 0.55, gain: 0.4 },
        { midi: 95, at: 0.42, dur: 0.45, gain: 0.3 },
      ],
      gain: 0.75,
      reverb: 0,
    },
    // Subir de nivel: arpegio ascendente de Sol mayor en dos octavas y acorde final.
    levelUp: {
      instrument: { ...bright, shimmer: 0.2 },
      notes: [
        { midi: 67, at: 0, dur: 0.1 },
        { midi: 71, at: 0.065, dur: 0.1 },
        { midi: 74, at: 0.13, dur: 0.1 },
        { midi: 79, at: 0.195, dur: 0.1 },
        { midi: 83, at: 0.26, dur: 0.1 },
        { midi: 86, at: 0.325, dur: 0.7 },
        { midi: 83, at: 0.325, dur: 0.7, gain: 0.4 },
        { midi: 79, at: 0.325, dur: 0.7, gain: 0.4 },
      ],
      gain: 0.8,
      reverb: 0,
    },
    // Perder una vida: "whoop" descendente de La4 a La3.
    lifeLost: {
      instrument: soft,
      notes: [{ midi: 69, at: 0, dur: 0.32, glideTo: 57 }],
      gain: 0.7,
      reverb: 0,
    },
    // Fin de partida: Sol4 → Fa4 → Mi4 y cierre en un acorde de Do mayor suave.
    gameOver: {
      instrument: { ...soft, shimmer: 0.08 },
      notes: [
        { midi: 67, at: 0, dur: 0.24 },
        { midi: 65, at: 0.22, dur: 0.24 },
        { midi: 64, at: 0.44, dur: 0.28 },
        { midi: 60, at: 0.68, dur: 0.6 },
        { midi: 64, at: 0.68, dur: 0.6, gain: 0.45 },
        { midi: 67, at: 0.68, dur: 0.6, gain: 0.4 },
      ],
      gain: 0.7,
      reverb: 0,
    },
  },
};
