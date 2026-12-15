import type { PartOfSpeech } from '@/features/vocabulary/api';
import type { StoryEndingType } from './api';

/** Cada tipo de final: icono, nombre y colores. */
export const endingTypeInfo: Record<
  StoryEndingType,
  { icon: string; label: string; box: string; text: string }
> = {
  good: {
    icon: '🌟',
    label: 'Final bueno',
    box: 'border-success/60 bg-success/10',
    text: 'text-success-strong',
  },
  neutral: {
    icon: '🙂',
    label: 'Final neutral',
    box: 'border-gold-fill/70 bg-gold-fill/10',
    text: 'text-gold',
  },
  bad: {
    icon: '🌧️',
    label: 'Final malo',
    box: 'border-primary/40 bg-primary/5',
    text: 'text-primary',
  },
};

/** Tipo de palabra del glosario, en español. */
export const glossaryPartOfSpeechLabels: Record<PartOfSpeech, string> = {
  noun: 'sustantivo',
  verb: 'verbo',
  adjective: 'adjetivo',
  adverb: 'adverbio',
  phrase: 'expresión',
};

/** Puntos por pregunta acertada (`gameConfig.stories.pointsPerCorrect`). */
export const POINTS_PER_CORRECT = 5;

/** "Finales 1/3". */
export const endingsLabel = (found: number, total: number) => `Finales ${found}/${total}`;

/** "1 punto", "5 puntos". */
export const pointsLabel = (points: number) => `${points} ${points === 1 ? 'punto' : 'puntos'}`;
