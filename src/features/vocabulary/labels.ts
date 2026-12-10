import type { BoxFilter, PartOfSpeech } from './api';

/** Nombre en español de cada tipo de palabra. */
export const partOfSpeechLabels: Record<PartOfSpeech, string> = {
  noun: 'Sustantivo',
  verb: 'Verbo',
  adjective: 'Adjetivo',
  adverb: 'Adverbio',
  phrase: 'Expresión',
};

/** Caja de Leitner en la que una palabra cuenta como dominada. */
export const MASTERED_BOX = 5;

/** Nombre de cada opción del filtro "Estado". */
export function boxFilterLabel(box: BoxFilter): string {
  if (box === 'new') return 'Nuevas';
  if (Number(box) === MASTERED_BOX) return 'Dominadas';
  return `Caja ${box}`;
}
