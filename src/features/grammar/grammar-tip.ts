import type { GrammarExampleDto, GrammarLessonDto } from './api';

/** Un párrafo más largo que esto ya no es una pista breve: se usa el más corto de la lección. */
const MAX_RULE_LENGTH = 220;

export type GrammarTip = { rule: string | null; example: GrammarExampleDto | null };

/**
 * Pista de la práctica, sacada de la lección (nunca del ejercicio, que delataría la respuesta): el
 * primer párrafo de la regla (o el más corto, si el primero es largo) y un ejemplo con su
 * traducción, que cambia con cada ejercicio. `null` si la lección no trae nada que mostrar.
 */
export function grammarTipFor(lesson: GrammarLessonDto, exerciseIndex: number): GrammarTip | null {
  const paragraphs = lesson.explanationEs.filter((paragraph) => paragraph.trim() !== '');
  const first = paragraphs[0];
  const rule =
    first === undefined || first.length <= MAX_RULE_LENGTH
      ? (first ?? null)
      : paragraphs.reduce((shortest, paragraph) =>
          paragraph.length < shortest.length ? paragraph : shortest,
        );
  const example =
    lesson.examples.length > 0 ? lesson.examples[exerciseIndex % lesson.examples.length] : null;
  return rule || example ? { rule, example } : null;
}
