import { useId, useState, type Ref } from 'react';
import { SpeakButton } from '@/shared/speech/SpeakButton';
import { useAutoplaySlow } from '@/shared/speech/useAutoplaySlow';
import { Button } from '@/shared/ui/Button';
import type { DialogueCharacterDto, DialogueQuality, DialogueTurnResultDto } from './api';
import { earnedLabel, qualityInfo } from './labels';

/** Avatar del personaje: el emoji en un círculo con el aro de marca. */
export function CharacterAvatar({
  character,
  className = 'size-11 text-2xl',
}: {
  character: DialogueCharacterDto;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-surface ring-2 ring-primary/30 ${className}`}
    >
      {character.avatar}
    </span>
  );
}

type CharacterBubbleProps = {
  character: DialogueCharacterDto;
  textEn: string;
  textEs: string;
  /** Decirla sola y lenta al aparecer (solo la última línea de la conversación). */
  autoplay?: boolean;
};

/** Lo que dice el personaje, a la izquierda, con "Traducir" para ver el texto en español. */
export function CharacterBubble({
  character,
  textEn,
  textEs,
  autoplay = false,
}: CharacterBubbleProps) {
  useAutoplaySlow(textEn, { enabled: autoplay });
  const [translated, setTranslated] = useState(false);
  const translationId = useId();
  return (
    <div className="flex max-w-[92%] items-end gap-2 self-start sm:max-w-[80%] sm:gap-3">
      <CharacterAvatar character={character} />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="ml-3 text-xs font-extrabold text-muted">
          {character.name}
          <span className="font-semibold"> · {character.roleEs}</span>
        </p>
        <div className="flex flex-col gap-2 rounded-3xl rounded-bl-md border-2 border-border bg-surface px-4 py-3 shadow-sm">
          <p lang="en" className="text-lg leading-snug font-semibold break-words">
            {textEn}
          </p>
          {translated && (
            <p
              id={translationId}
              lang="es"
              className="border-t-2 border-dashed border-border pt-2 break-words text-muted italic"
            >
              {textEs}
            </p>
          )}
          <div className="flex items-center gap-2">
            <SpeakButton text={textEn} size="sm" />
            <button
              type="button"
              aria-pressed={translated}
              aria-controls={translated ? translationId : undefined}
              onClick={() => setTranslated((value) => !value)}
              className="-mx-1 inline-flex min-h-8 items-center gap-1 self-start rounded-lg px-1 text-sm font-bold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span aria-hidden="true">🌐</span>
              Traducir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Tu respuesta, a la derecha y en el color primario. */
export function UserBubble({
  textEn,
  quality,
}: {
  textEn: string;
  quality: DialogueQuality | null;
}) {
  return (
    <div className="flex max-w-[88%] flex-col items-end gap-1 self-end sm:max-w-[75%]">
      <p className="mr-3 text-xs font-extrabold text-muted">
        Tú
        {quality && <span className="sr-only"> ({qualityInfo[quality].short})</span>}
      </p>
      <p
        lang="en"
        className="rounded-3xl rounded-br-md bg-primary px-4 py-3 text-lg leading-snug font-semibold break-words text-on-primary shadow-[0_3px_0_0_rgb(0_0_0/0.2)]"
      >
        {quality && (
          <span aria-hidden="true" className="mr-1.5">
            {qualityInfo[quality].icon}
          </span>
        )}
        {textEn}
      </p>
    </div>
  );
}

type TurnFeedbackProps = {
  result: DialogueTurnResultDto;
  onContinue: () => void;
  continueRef: Ref<HTMLButtonElement>;
};

/** Corrección del turno bajo tu respuesta, con la mejor si no la elegiste, y "Continuar". */
export function TurnFeedback({ result, onContinue, continueRef }: TurnFeedbackProps) {
  const info = qualityInfo[result.quality];
  return (
    <div
      className={`flex w-full flex-col gap-3 rounded-3xl border-2 p-4 sm:p-5 ${info.box} ${
        result.quality === 'wrong' ? 'motion-safe:animate-shake' : 'motion-safe:animate-pop'
      }`}
    >
      <div role="status" aria-label="Corrección" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={`text-xl font-extrabold ${info.text}`}>
            <span aria-hidden="true">{info.icon} </span>
            {info.title}
          </p>
          <span className="rounded-full bg-surface px-3 py-0.5 text-sm font-extrabold text-foreground ring-2 ring-border">
            {earnedLabel(result.pointsAwarded)}
          </span>
        </div>
        <p className="break-words">{result.feedbackEs}</p>
        {result.quality !== 'best' && (
          <p className="rounded-2xl border-l-4 border-success bg-surface px-3 py-2 break-words">
            <span className="text-sm font-bold text-muted">Mejor respuesta: </span>
            <span lang="en" className="font-extrabold text-success-strong">
              {result.bestTextEn}
            </span>
          </p>
        )}
      </div>
      <Button
        ref={continueRef}
        onClick={onContinue}
        className="w-full text-lg sm:w-auto sm:self-end"
      >
        Continuar <span aria-hidden="true">→</span>
      </Button>
    </div>
  );
}
