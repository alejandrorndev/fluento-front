import { ButtonLink } from '@/shared/ui/ButtonLink';

type SurvivalLockedProps = { startedWords: number; requiredWords: number };

/** Supervivencia bloqueada: cuántas palabras faltan por empezar, con barra de progreso. */
export function SurvivalLocked({ startedWords, requiredWords }: SurvivalLockedProps) {
  const started = Math.min(startedWords, requiredWords);
  const percent = requiredWords > 0 ? Math.round((started / requiredWords) * 100) : 0;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg font-bold">
        <span aria-hidden="true">🔒 </span>Aprende {requiredWords} palabras para desbloquear (
        {started}/{requiredWords})
      </p>
      <div
        role="progressbar"
        aria-label="Palabras para desbloquear"
        aria-valuemin={0}
        aria-valuemax={requiredWords}
        aria-valuenow={started}
        aria-valuetext={`${started} de ${requiredWords} palabras`}
        className="h-4 overflow-hidden rounded-full bg-border"
      >
        <div
          className="h-full rounded-full bg-error shadow-[inset_0_-3px_0_0_rgb(0_0_0/0.15)] transition-[width] duration-700 motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>
      <ButtonLink to="/study" variant="secondary" className="self-start">
        Ir a Estudiar
      </ButtonLink>
    </div>
  );
}
