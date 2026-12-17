import type { CefrLevel } from '@/features/vocabulary/api';
import { exampleSentence, parseStoryParagraph, stripGlossary } from './glossary-text';
import { GlossaryWord } from './GlossaryWord';
import { SpeakButton } from '@/shared/speech/SpeakButton';
import { useAutoplaySlow } from '@/shared/speech/useAutoplaySlow';

/**
 * Los párrafos del nodo, en inglés, con las palabras del glosario como botones. Al aparecer el
 * nodo se lee entero, lento (si la reproducción automática está activa).
 */
export function StoryText({
  paragraphs,
  cefrLevel,
}: {
  paragraphs: string[];
  cefrLevel: CefrLevel;
}) {
  useAutoplaySlow(paragraphs.map(stripGlossary).join(' '));
  return (
    <div className="flex flex-col gap-5">
      {paragraphs.map((paragraph, index) => (
        // `lang="en"` solo en el párrafo: el 🔊 de al lado tiene nombre en español.
        <div key={index} className="flex items-start gap-2">
          <p
            lang="en"
            className="min-w-0 flex-1 text-lg leading-8 break-words text-pretty sm:text-[1.1875rem] sm:leading-9"
          >
            {parseStoryParagraph(paragraph).map((segment, segmentIndex) =>
              segment.kind === 'text' ? (
                <span key={segmentIndex}>{segment.text}</span>
              ) : (
                <GlossaryWord
                  key={segmentIndex}
                  term={segment.term}
                  meaningEs={segment.meaningEs}
                  partOfSpeech={segment.partOfSpeech}
                  exampleEn={exampleSentence(paragraph, segment.term)}
                  cefrLevel={cefrLevel}
                />
              ),
            )}
          </p>
          <SpeakButton
            text={stripGlossary(paragraph)}
            label={`Escuchar el párrafo ${index + 1}`}
            size="sm"
            className="mt-0.5"
          />
        </div>
      ))}
    </div>
  );
}
