import type { WriteHintDto } from './api';

/*
 * Pistas de ayuda en los ejercicios. Tras `SESSION_MISTAKES_BEFORE_TIP` fallos en la misma sesión
 * (partida o intento), cada ejercicio siguiente muestra su pista antes de responder. Usar la pista no
 * cambia los puntos.
 */

/** Fallos en la sesión a partir de los cuales los ejercicios siguientes muestran la pista. */
export const SESSION_MISTAKES_BEFORE_TIP = 3;

/** La sesión ya acumula fallos suficientes para mostrar la pista. */
export function tipsUnlocked(mistakes: number): boolean {
  return mistakes >= SESSION_MISTAKES_BEFORE_TIP;
}

/** Pista de un ejercicio `write` (la manda el back). */
export type WriteHint = Pick<WriteHintDto, 'firstLetter' | 'length'> &
  Partial<Pick<WriteHintDto, 'wordCount' | 'exampleEs'>>;

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * "Empieza por «r» y tiene 8 letras"; con varias palabras, "Empieza por «f», son 2 palabras y tiene 8 letras".
 * Sin primera letra (la respuesta tiene una sola letra), "Tiene 1 letra".
 */
export function writeHintText({ firstLetter, length, wordCount }: WriteHint): string {
  const parts: string[] = [];
  if (firstLetter) parts.push(`empieza por «${firstLetter}»`);
  if (wordCount && wordCount > 1) parts.push(`son ${wordCount} palabras`);
  parts.push(`tiene ${plural(length, 'letra', 'letras')}`);
  const text = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}` : parts[0];
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Palabras de una frase en inglés, sin la puntuación de los bordes. */
function wordsOf(text: string): string[] {
  return text
    .split(/\s+/)
    .map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter((word) => word !== '');
}

/** Primera letra de lo que suena, en minúscula ("" si no hay). */
export function firstLetterOf(text: string): string {
  return (wordsOf(text)[0]?.[0] ?? '').toLowerCase();
}

/** "Son 3 palabras: c… a… s…": cuántas palabras y con qué letra empieza cada una. */
export function dictationHintText(text: string): string {
  const words = wordsOf(text);
  const initials = words.map((word) => `${word[0].toLowerCase()}…`).join(' ');
  return `${words.length === 1 ? 'Es 1 palabra' : `Son ${words.length} palabras`}: ${initials}`;
}
