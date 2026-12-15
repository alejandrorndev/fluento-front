import type { GrammarExerciseDto, SubmitGrammarAttemptBody } from './api';

/** Respuesta guardada en el navegador hasta enviar el intento. */
export type LocalAnswer = { optionId: string } | { wordIds: string[] };
export type LocalAnswers = Record<string, LocalAnswer>;

/** Porcentaje para aprobar (`gameConfig.grammar.passPercent` del back). Solo se usa en textos. */
export const PASS_PERCENT = 70;

/** Cuerpo del envío, en el orden de los ejercicios; los que falten no se envían. */
export function toSubmitBody(
  exercises: GrammarExerciseDto[],
  answers: LocalAnswers,
): SubmitGrammarAttemptBody {
  return {
    answers: exercises.flatMap((exercise) => {
      const answer = answers[exercise.exerciseId];
      return answer ? [{ exerciseId: exercise.exerciseId, ...answer }] : [];
    }),
  };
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
