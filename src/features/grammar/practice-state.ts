import type { GrammarAnswerDto, GrammarExerciseDto, GrammarExerciseResultDto } from './api';

/** Respuesta en curso del ejercicio en pantalla, antes de comprobarla. */
export type LocalAnswer = { optionId: string } | { wordIds: string[] };

/** Porcentaje para aprobar (`gameConfig.grammar.passPercent` del back). Solo se usa en textos. */
export const PASS_PERCENT = 70;

/** La respuesta está lista para comprobar: opción elegida, o todas las fichas puestas. */
export function isAnswerComplete(
  exercise: GrammarExerciseDto,
  answer: LocalAnswer | undefined,
): boolean {
  if (!answer) return false;
  if (exercise.type === 'choice') return 'optionId' in answer;
  return 'wordIds' in answer && answer.wordIds.length === exercise.words.length;
}

/** Cuerpo de `POST /grammar/attempts/:id/answers`. */
export function toAnswerBody(exerciseId: string, answer: LocalAnswer): GrammarAnswerDto {
  return { exerciseId, ...answer };
}

/** Respuestas guardadas por ejercicio. */
export function resultsById(
  results: GrammarExerciseResultDto[],
): Record<string, GrammarExerciseResultDto> {
  return Object.fromEntries(results.map((result) => [result.exerciseId, result]));
}

/**
 * Dónde retomar: el primer ejercicio sin respuesta guardada. Si ya están todos, el último (que
 * muestra su corrección y "Ver resultado").
 */
export function resumeIndex(
  exercises: GrammarExerciseDto[],
  answered: Record<string, unknown>,
): number {
  const index = exercises.findIndex((exercise) => !(exercise.exerciseId in answered));
  return index === -1 ? Math.max(0, exercises.length - 1) : index;
}

/** Frase con las palabras en el orden de `ids`. */
export function sentenceFrom(words: { id: string; text: string }[], ids: string[]): string {
  const byId = new Map(words.map((word) => [word.id, word.text]));
  return ids
    .map((id) => byId.get(id))
    .filter((text): text is string => text !== undefined)
    .join(' ');
}

/** "8 de 10 (80 %)". */
export function percentOf(score: number, total: number): number {
  return total > 0 ? Math.round((score / total) * 100) : 0;
}
