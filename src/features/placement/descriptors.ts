import { CAN_DO } from '@/features/profile/levels';
import type { PlacementLevel, PlacementSkill } from './api';

/*
 * Lo propio del examen. Los descriptores "Puedo…" salen de `CAN_DO` (`profile/levels.ts`), la
 * única fuente que comparten la bienvenida, Ajustes y el examen.
 */

const PLACEMENT_LEVELS: readonly PlacementLevel[] = ['A1', 'A2', 'B1', 'B2'];

/** Frase "Puedo…" que acompaña al nivel del resultado: el resumen de cada nivel. */
export const LEVEL_CAN_DO: Readonly<Record<PlacementLevel, string>> = {
  A1: CAN_DO.A1[0],
  A2: CAN_DO.A2[0],
  B1: CAN_DO.B1[0],
  B2: CAN_DO.B2[0],
};

/** Descriptores de cada nivel que se ofrecen en la autoevaluación. */
const SELF_ASSESSMENT_PER_LEVEL = 2;

/**
 * Casillas de la autoevaluación opcional (se guardan, no cambian las preguntas): los dos primeros
 * descriptores de cada nivel, con un id estable `a1-1`, `a1-2`, `a2-1`…
 */
export const SELF_ASSESSMENT: readonly { id: string; level: PlacementLevel; text: string }[] =
  PLACEMENT_LEVELS.flatMap((level) =>
    CAN_DO[level].slice(0, SELF_ASSESSMENT_PER_LEVEL).map((text, index) => ({
      id: `${level.toLowerCase()}-${index + 1}`,
      level,
      text,
    })),
  );

export const SKILL_LABELS: Record<PlacementSkill, string> = {
  grammar: 'Gramática',
  vocabulary: 'Vocabulario',
  reading: 'Lectura',
  listening: 'Comprensión auditiva',
};
