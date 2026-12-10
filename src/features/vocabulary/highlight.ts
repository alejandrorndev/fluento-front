export type TextSegment = { text: string; highlighted: boolean };

/** Sufijos regulares que se aceptan tras el término: "meeting" resalta "meetings", "postpone" resalta "postponed". */
const INFLECTION = '(?:s|es|d|ed|ing)?';
/** Letra o número: lo que no puede tocar el término por fuera para contar como palabra completa. */
const WORD_CHAR = '[\\p{L}\\p{N}]';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Divide la frase en trozos, marcando las apariciones del término como palabra completa
 * (sin distinguir mayúsculas y con sus terminaciones regulares). El back devuelve la frase sin marcas.
 */
export function highlightTerm(sentence: string, term: string): TextSegment[] {
  const words = term.trim().split(/\s+/).filter(Boolean).map(escapeRegExp);
  if (words.length === 0) return [{ text: sentence, highlighted: false }];

  const pattern = new RegExp(
    `(?<!${WORD_CHAR})${words.join('\\s+')}${INFLECTION}(?!${WORD_CHAR})`,
    'giu',
  );

  const segments: TextSegment[] = [];
  let lastIndex = 0;
  for (const match of sentence.matchAll(pattern)) {
    if (match.index > lastIndex) {
      segments.push({ text: sentence.slice(lastIndex, match.index), highlighted: false });
    }
    segments.push({ text: match[0], highlighted: true });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < sentence.length) {
    segments.push({ text: sentence.slice(lastIndex), highlighted: false });
  }
  return segments;
}
