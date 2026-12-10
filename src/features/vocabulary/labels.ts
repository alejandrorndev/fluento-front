import type { BoxFilter, CefrLevel, PartOfSpeech } from './api';

/** Nombre en español de cada tipo de palabra. */
export const partOfSpeechLabels: Record<PartOfSpeech, string> = {
  noun: 'Sustantivo',
  verb: 'Verbo',
  adjective: 'Adjetivo',
  adverb: 'Adverbio',
  phrase: 'Expresión',
};

/**
 * Color de cada nivel: verde para lo básico, violeta para el intermedio, naranja para lo avanzado.
 * `badge` lleva texto `on-primary` encima: usa las variantes fuertes, que cumplen AA en ambos modos.
 * `stripe` es decorativo (sin texto).
 */
export const levelColorClasses: Record<CefrLevel, { badge: string; stripe: string }> = {
  A1: { badge: 'bg-success-strong', stripe: 'bg-success' },
  A2: { badge: 'bg-success-strong', stripe: 'bg-success' },
  B1: { badge: 'bg-primary', stripe: 'bg-primary' },
  B2: { badge: 'bg-streak-strong', stripe: 'bg-streak' },
  C1: { badge: 'bg-error', stripe: 'bg-error' },
  C2: { badge: 'bg-error', stripe: 'bg-error' },
};

/** Caja de Leitner en la que una palabra cuenta como dominada. */
export const MASTERED_BOX = 5;

/** Nombre de cada opción del filtro "Estado". */
export function boxFilterLabel(box: BoxFilter): string {
  if (box === 'new') return 'Nuevas';
  if (Number(box) === MASTERED_BOX) return 'Dominadas';
  return `Caja ${box}`;
}
