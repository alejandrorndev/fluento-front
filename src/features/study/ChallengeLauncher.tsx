import { Button } from '@/shared/ui/Button';
import { nothingToStudyReason } from './api';
import { nextCefrLevel } from './next-level';
import { AnswerErrorAlert } from './parts';
import { useStartSession } from './queries';

type ChallengeLauncherProps = {
  /** Nivel de inglés actual del usuario; sin siguiente (B2) no se ofrece el reto. */
  currentLevel: string | undefined;
  className?: string;
};

/**
 * Botón "Sesión reto 🔥": 5 palabras del nivel de inglés siguiente, fuera del cupo diario
 * (`mode: 'challenge'`). Si el back responde `no-challenge`, lo dice con un mensaje amable; con
 * `challenge-limit` (ya practicó las 5 de hoy), invita a volver mañana.
 */
export function ChallengeLauncher({ currentLevel, className = '' }: ChallengeLauncherProps) {
  const start = useStartSession();
  const nextLevel = nextCefrLevel(currentLevel);
  if (!nextLevel) return null;

  const reason = nothingToStudyReason(start.error);
  const otherError = start.error && reason === null ? start.error : null;

  return (
    <div className={`flex w-full flex-col items-center gap-2 text-center ${className}`}>
      {reason !== null ? (
        <p
          role="status"
          className="w-full rounded-2xl border-2 border-streak/40 bg-streak/10 px-4 py-3 font-semibold"
        >
          <span aria-hidden="true">🌙 </span>
          {reason === 'challenge-limit'
            ? 'Ya practicaste las palabras reto de hoy. Vuelve mañana.'
            : 'No hay más palabras de reto por ahora.'}
        </p>
      ) : (
        <>
          <Button
            variant="secondary"
            onClick={() => start.mutate({ mode: 'challenge' })}
            disabled={start.isPending}
            className="w-full sm:w-auto"
          >
            {start.isPending ? (
              'Preparando…'
            ) : (
              <>
                Sesión reto <span aria-hidden="true">🔥</span> (5 palabras de {nextLevel})
              </>
            )}
          </Button>
          <p className="text-sm text-muted">
            Palabras del siguiente nivel de inglés ({nextLevel}). No cuentan en tu cupo de hoy.
          </p>
        </>
      )}
      {otherError && (
        <AnswerErrorAlert error={otherError} onRetry={() => start.mutate({ mode: 'challenge' })} />
      )}
    </div>
  );
}
