import type { PartOfSpeech } from '@/features/vocabulary/api';

/**
 * Marcador del glosario de las historias: `{{palabra|traducción|tipo}}`. Es la versión con tres
 * partes de los `{{...}}` de Gramática (`@/features/grammar/marked-text`).
 */
const MARKER = /\{\{([^{}|]+)\|([^{}|]+)\|([^{}|]+)\}\}/g;

const PARTS_OF_SPEECH: readonly string[] = ['noun', 'verb', 'adjective', 'adverb', 'phrase'];

export type GlossaryTerm = { term: string; meaningEs: string; partOfSpeech: PartOfSpeech };

export type StorySegment = { kind: 'text'; text: string } | ({ kind: 'term' } & GlossaryTerm);

const isPartOfSpeech = (value: string): value is PartOfSpeech => PARTS_OF_SPEECH.includes(value);

/**
 * Divide un párrafo en texto y palabras del glosario. Un marcador con un tipo desconocido se deja
 * como texto (solo la palabra), para no mostrar llaves nunca.
 */
export function parseStoryParagraph(paragraph: string): StorySegment[] {
  const segments: StorySegment[] = [];
  let pending = '';
  let lastIndex = 0;
  for (const match of paragraph.matchAll(MARKER)) {
    pending += paragraph.slice(lastIndex, match.index);
    const [, term, meaningEs, type] = match.map((part) => part.trim());
    if (isPartOfSpeech(type)) {
      if (pending) segments.push({ kind: 'text', text: pending });
      pending = '';
      segments.push({ kind: 'term', term, meaningEs, partOfSpeech: type });
    } else {
      pending += match[1];
    }
    lastIndex = match.index + match[0].length;
  }
  pending += paragraph.slice(lastIndex);
  if (pending) segments.push({ kind: 'text', text: pending });
  return segments;
}

/** Texto plano: cada marcador queda solo con la palabra. */
export function stripGlossary(text: string): string {
  return text.replace(MARKER, '$1');
}

/** Máximo de `exampleEn` en `POST /my-words`. */
const EXAMPLE_MAX_LENGTH = 300;

/**
 * Frase del párrafo que contiene la palabra marcada, sin marcadores, para usarla como ejemplo de la
 * palabra propia. `null` si no se encuentra o es demasiado larga.
 */
export function exampleSentence(paragraph: string, term: string): string | null {
  const sentences = paragraph.match(/[^.!?]+(?:[.!?]+["”’]?|$)/g) ?? [paragraph];
  const marker = `{{${term}|`;
  const raw = sentences.find((sentence) => sentence.includes(marker));
  if (!raw) return null;
  const sentence = stripGlossary(raw).trim();
  if (!sentence.toLowerCase().includes(term.toLowerCase())) return null;
  return sentence.length <= EXAMPLE_MAX_LENGTH ? sentence : null;
}
