import type { CefrLevel } from '@/features/vocabulary/api';
import { exampleSentence, parseStoryParagraph } from './glossary-text';
import { GlossaryWord } from './GlossaryWord';

/** Los párrafos del nodo, en inglés, con las palabras del glosario como botones. */
export function StoryText({
  paragraphs,
  cefrLevel,
}: {
  paragraphs: string[];
  cefrLevel: CefrLevel;
}) {
  return (
    <div lang="en" className="flex flex-col gap-5">
      {paragraphs.map((paragraph, index) => (
        <p
          key={index}
          className="text-lg leading-8 break-words text-pretty sm:text-[1.1875rem] sm:leading-9"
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
      ))}
    </div>
  );
}
