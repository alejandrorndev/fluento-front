import { useState } from 'react';
import { AnswerErrorAlert } from '@/features/study/parts';
import { isRecognitionSupported } from '@/shared/speech/recognition';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { UnsupportedNotice } from './Notices';
import { useStartPronunciationSession } from './queries';

/** `/pronunciation`: en qué consiste y "Empezar". */
export function PronunciationStartPage() {
  const start = useStartPronunciationSession();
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
          Excelente suma 5 puntos; bien, 2.
        </p>
        {!supported && <UnsupportedNotice />}
        {start.error && <AnswerErrorAlert error={start.error} onRetry={begin} />}
        <Button onClick={begin} disabled={start.isPending} className="w-full text-lg sm:w-auto">
          {start.isPending ? 'Preparando…' : 'Empezar'}
        </Button>
      </Card>
    </section>
  );
}
