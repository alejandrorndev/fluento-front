import { useState } from 'react';
import { AnswerErrorAlert } from '@/features/study/parts';
import { isRecognitionSupported } from '@/shared/speech/recognition';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { UnsupportedNotice } from './Notices';
import { useActivePronunciationSessionId, useStartPronunciationSession } from './queries';

/**
 * `/pronunciation`: en qué consiste y "Empezar". Con una sesión a medias, "Continuar" (y
 * "Empezar otra", que la abandona).
 */
export function PronunciationStartPage() {
  const start = useStartPronunciationSession();
  const activeSessionId = useActivePronunciationSessionId();
  const [supported] = useState(isRecognitionSupported);
  const begin = () => start.mutate();

  return (
    <section className="mx-auto flex w-full max-w-180 flex-col gap-6">
      <h1 className="text-3xl font-extrabold text-primary">Pronunciar</h1>
      <Card className="flex flex-col items-center gap-4 text-center">
        <span aria-hidden="true" className="text-6xl motion-safe:animate-pop">
          🎤
        </span>
        <p className="text-xl font-bold">
          Escucha, dilo en voz alta y mira qué palabras te entendí.
        </p>
        <p className="text-muted">
          8 ítems: 5 palabras y 3 frases de tu nivel. Tienes 3 intentos por ítem y cuenta el mejor.
          Excelente suma 5 puntos; bien, 2, y se suman en cuanto lo dices.
        </p>
        {!supported && <UnsupportedNotice />}
        {start.error && <AnswerErrorAlert error={start.error} onRetry={begin} />}
        {activeSessionId ? (
          <>
            <p className="font-bold text-primary">
              <span aria-hidden="true">⏸️ </span>Tienes una sesión a medias: lo que ganaste ya es
              tuyo.
            </p>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row-reverse">
              <ButtonLink to={`/pronunciation/${activeSessionId}`} className="text-lg">
                Continuar <span aria-hidden="true">→</span>
              </ButtonLink>
              <Button variant="secondary" onClick={begin} disabled={start.isPending}>
                {start.isPending ? 'Preparando…' : 'Empezar otra'}
              </Button>
            </div>
          </>
        ) : (
          <Button onClick={begin} disabled={start.isPending} className="w-full text-lg sm:w-auto">
            {start.isPending ? 'Preparando…' : 'Empezar'}
          </Button>
        )}
      </Card>
    </section>
  );
}
