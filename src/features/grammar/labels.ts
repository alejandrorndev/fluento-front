import type { CefrLevel } from '@/features/vocabulary/api';

/** Nombre de cada nivel en el camino de Gramática. */
export const grammarLevelNames: Partial<Record<CefrLevel, string>> = {
  A1: 'Básico',
  A2: 'Elemental',
  B1: 'Intermedio',
};

/** "9/10". */
export const scoreLabel = (score: number, total: number) => `${score}/${total}`;
