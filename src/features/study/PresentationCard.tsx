import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import type { ExerciseDto, PresentationDto } from './api';
import { SpokenSentence, SpokenTerm, WordTags } from './parts';
import { useFocusOnMount } from './use-focus-on-mount';

type PresentationCardProps = {
  word: ExerciseDto['word'];
  term: string | undefined;
  presentation: PresentationDto;
  onContinue: () => void;
};

/** Tarjeta de una palabra nueva antes de su ejercicio. No se califica ni llama a la API. */
export function PresentationCard({ word, term, presentation, onContinue }: PresentationCardProps) {
  const buttonRef = useFocusOnMount<HTMLButtonElement>();

  return (
    <Card
      role="region"
      aria-label="Palabra nueva"
      className="flex flex-col gap-4 motion-safe:animate-pop"
    >
      <p className="self-start rounded-full bg-primary/15 px-3 py-1 text-sm font-extrabold text-primary">
        <span aria-hidden="true">✨ </span>Palabra nueva
      </p>
      {term && <SpokenTerm term={term} className="text-4xl sm:text-5xl" />}
      <WordTags partOfSpeech={word.partOfSpeech} cefrLevel={word.cefrLevel} />
      <p className="text-2xl font-bold text-primary">{presentation.meaningEs}</p>
      {/* Las palabras propias pueden no tener ejemplo. */}
      {presentation.exampleEn && (
        <div className="flex flex-col gap-2">
          <SpokenSentence sentence={presentation.exampleEn} term={term} />
          {presentation.exampleEs && <p className="px-4 text-muted">{presentation.exampleEs}</p>}
        </div>
      )}
      <Button ref={buttonRef} onClick={onContinue} className="w-full text-lg sm:w-auto sm:self-end">
        ¡Entendido!
      </Button>
    </Card>
  );
}
