import { useState } from 'react';
import { MicButton } from '@/shared/speech/MicButton';
import { isRecognitionSupported, type RecognitionResult } from '@/shared/speech/recognition';
import type { DialogueChoiceDto } from './api';
import { matchSpokenChoice } from './spoken-choice';

type Heard = { transcript: string; choice: DialogueChoiceDto | null };

type SayYourAnswerProps = {
  choices: DialogueChoiceDto[];
  disabled?: boolean;
  /** La opción reconocida (o `null`), para resaltarla. La confirmación es un clic en ella. */
  onMatch: (choiceId: string | null) => void;
};

/**
 * 🎤 opcional "Di tu respuesta": se puntúa lo oído contra las opciones en el cliente. No pinta
 * nada si el navegador no reconoce voz.
 */
export function SayYourAnswer({ choices, disabled, onMatch }: SayYourAnswerProps) {
  const [supported] = useState(isRecognitionSupported);
  const [heard, setHeard] = useState<Heard | null>(null);

  const onResult = ({ transcript, alternatives }: RecognitionResult) => {
    const choice = matchSpokenChoice(choices, alternatives);
    setHeard({ transcript, choice });
    onMatch(choice?.id ?? null);
  };

  if (!supported) return null;

  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border p-3">
      <MicButton
        label="Di tu respuesta"
        size="md"
        hideWhenUnsupported
        disabled={disabled}
        onResult={onResult}
        onStateChange={(state) => {
          if (state.status === 'listening' && heard) {
            setHeard(null);
            onMatch(null);
          }
        }}
      />
      <div aria-live="polite" className="text-center">
        {heard?.choice && (
          <p className="break-words">
            <span className="font-extrabold text-primary">Entendí: </span>
            <span lang="en">“{heard.transcript}”</span>
            <span className="block text-sm text-muted">
              Toca la opción resaltada para confirmarla.
            </span>
          </p>
        )}
        {heard && !heard.choice && (
          <p className="break-words">
            <span className="block text-sm text-muted">
              Entendí: <span lang="en">“{heard.transcript}”</span>
            </span>
            No reconocí ninguna opción, inténtalo de nuevo o elige con un clic.
          </p>
        )}
      </div>
    </div>
  );
}
