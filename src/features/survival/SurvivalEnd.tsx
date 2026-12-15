import { NewAchievements } from '@/features/achievements/NewAchievements';
import type { AchievementDto } from '@/features/achievements/api';
import { AnswerErrorAlert } from '@/features/study/parts';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import type { SurvivalFinishedReason, SurvivalRunDto } from './api';
import { useStartSurvivalRun } from './queries';

const endings: Record<SurvivalFinishedReason, { title: string; icon: string }> = {
  lost: { title: '¡Sin vidas!', icon: '💔' },
  cleared: { title: '¡Las respondiste todas!', icon: '🌟' },
  abandoned: { title: 'Partida terminada', icon: '🏁' },
};

type SurvivalEndProps = {
  run: SurvivalRunDto;
  /** Solo se sabe al terminar en esta pantalla; al recargar una partida terminada no se muestra. */
  isNewRecord: boolean;
  /** Logros que ganó la partida; como el récord, solo se conocen al terminar en esta pantalla. */
  newAchievements?: AchievementDto[];
};

/** Fin de partida: motivo, aciertos, puntos, récord, logros ganados y "Jugar otra vez". */
export function SurvivalEnd({ run, isNewRecord, newAchievements = [] }: SurvivalEndProps) {
  const start = useStartSurvivalRun();
  const playRef = useFocusOnMount<HTMLButtonElement>();
  const ending = endings[run.finishedReason ?? 'abandoned'];
  const playAgain = () => start.mutate();
  const stats = [
    { label: 'Aciertos', value: run.score, icon: '🎯', className: 'bg-success/15' },
    { label: 'Puntos ganados', value: run.pointsAwarded, icon: '⭐', className: 'bg-gold-fill/15' },
  ];

  return (
    <section className="flex flex-col gap-6">
      <Card className="relative flex flex-col items-center gap-2 overflow-hidden pt-8 text-center motion-safe:animate-pop">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-2 bg-brand-warm" />
        <span aria-hidden="true" className="text-6xl">
          {ending.icon}
        </span>
        <h1 className="text-3xl font-extrabold text-primary">{ending.title}</h1>
      </Card>

      {isNewRecord && (
        <Card
          role="status"
          className="flex flex-col items-center gap-1 border-4 border-gold-fill bg-gold-fill/15 text-center motion-safe:animate-level-up"
        >
          <p className="text-2xl font-extrabold text-gold">
            <span aria-hidden="true">🏆 </span>¡Nuevo récord!
          </p>
          <p className="font-semibold text-muted">Tu mejor partida hasta ahora.</p>
        </Card>
      )}

      <NewAchievements achievements={newAchievements} />

      <dl className="grid grid-cols-2 gap-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className={`flex flex-col items-center gap-1 rounded-3xl border-2 border-border p-4 ${stat.className}`}
          >
            <dt className="text-sm font-bold text-muted">
              <span aria-hidden="true">{stat.icon} </span>
              {stat.label}
            </dt>
            <dd className="text-3xl font-extrabold text-foreground">{stat.value}</dd>
          </div>
        ))}
      </dl>

      {!isNewRecord && (
        <p className="text-center font-semibold text-muted">
          <span aria-hidden="true">🏆 </span>Tu récord:{' '}
          <strong className="font-extrabold text-gold">{run.bestScore}</strong>
        </p>
      )}

      {start.error && <AnswerErrorAlert error={start.error} onRetry={playAgain} />}
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <ButtonLink to="/" variant="secondary">
          Volver al inicio
        </ButtonLink>
        <Button ref={playRef} onClick={playAgain} disabled={start.isPending} className="text-lg">
          {start.isPending ? 'Preparando…' : 'Jugar otra vez'}
        </Button>
      </div>
    </section>
  );
}
