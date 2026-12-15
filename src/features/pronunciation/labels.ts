import type { PronunciationItemKind, PronunciationQuality } from './api';

export const kindLabels: Record<PronunciationItemKind, string> = {
  word: 'Palabra',
  phrase: 'Frase',
};

/** Calidad de un intento: semáforo, título, nombre corto y colores. */
export const qualityInfo: Record<
  PronunciationQuality,
  { icon: string; title: string; short: string; box: string; text: string }
> = {
  excellent: {
    icon: '🟢',
    title: '¡Excelente!',
    short: 'Excelente',
    box: 'border-success/60 bg-success/10',
    text: 'text-success-strong',
  },
  good: {
    icon: '🟡',
    title: '¡Bien!',
    short: 'Bien',
    box: 'border-gold-fill/70 bg-gold-fill/10',
    text: 'text-gold',
  },
  retry: {
    icon: '🔴',
    title: 'Inténtalo otra vez',
    short: 'A repetir',
    box: 'border-error/50 bg-error/10',
    text: 'text-error',
  },
};

/** "1 punto", "5 puntos". */
export const pointsLabel = (points: number) => `${points} ${points === 1 ? 'punto' : 'puntos'}`;

/** "1 intento", "2 intentos". */
export const attemptsLabel = (count: number) => `${count} ${count === 1 ? 'intento' : 'intentos'}`;
