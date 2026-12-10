import type { PartOfSpeech } from './api';

/** Nombre en español de cada tipo de palabra. */
export const partOfSpeechLabels: Record<PartOfSpeech, string> = {
  noun: 'Sustantivo',
  verb: 'Verbo',
  adjective: 'Adjetivo',
  adverb: 'Adverbio',
  phrase: 'Expresión',
};
