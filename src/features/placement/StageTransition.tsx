import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';

/** Entre la etapa 1 y la 2. No revela la ruta. */
export function StageTransition({
  questions,
  onContinue,
}: {
  /** Preguntas de la etapa 2. */
  questions: number;
  onContinue: () => void;
}) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  return (
    <Card className="flex flex-col items-center gap-4 text-center motion-safe:animate-pop">
      <span aria-hidden="true" className="text-5xl">
        💪
      </span>
      <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold outline-none">
        ¡Vas bien! Unas preguntas más para afinar
      </h2>
      <p className="font-semibold text-muted">
        Terminaste la etapa 1 de 2. La etapa 2 tiene {questions} preguntas más.
      </p>
      <Button onClick={onContinue}>Continuar</Button>
    </Card>
  );
}
