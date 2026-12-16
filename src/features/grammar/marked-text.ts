import type { TextSegment } from '@/features/vocabulary/highlight';

const MARKER = /\{\{(.+?)\}\}/g;

/**
 * Divide un ejemplo en trozos y marca lo que va entre `{{` y `}}` (la parte clave de la lección).
 * Las llaves no se muestran; sin marcas devuelve la frase entera sin resaltar.
 */
export function parseMarkedText(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(MARKER)) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index), highlighted: false });
    }
    segments.push({ text: match[1], highlighted: true });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) segments.push({ text: text.slice(lastIndex), highlighted: false });
  return segments;
}

/** Texto plano sin las llaves. */
export function stripMarkers(text: string): string {
  return text.replace(MARKER, '$1');
}

/** Hueco de los ejercicios `choice`. */
export const BLANK = '___';

/** La frase trae el hueco `___`. */
export function hasBlank(prompt: string): boolean {
  return prompt.includes(BLANK);
}

/** Parte la frase en lo que va antes y después del hueco. */
export function splitAtBlank(prompt: string): [string, string] {
  const index = prompt.indexOf(BLANK);
  if (index === -1) return [prompt, ''];
  return [prompt.slice(0, index), prompt.slice(index + BLANK.length)];
}
