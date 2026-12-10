import { useStats } from '@/features/gamification/queries';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { StudyErrorCode, type SessionSummaryDto } from './api';
import { useStartSession } from './queries';
import { DailyBonus, LevelUpCard, StreakCard, SummaryLevelProgress } from './SummaryGameCards';
import { UpToDate } from './UpToDate';

type Stat = { label: string; value: number; icon: string; className: string };

/** Resumen de una sesión completada: puntos (con el bono del día), racha, nivel y palabras falladas. */
export function SessionSummary({ summary }: { summary: SessionSummaryDto }) {
  const start = useStartSession();
  const userStats = useStats();
  // Recién invalidada (al completar) se espera a la versión nueva.
  const statsLoading = userStats.isPending || (userStats.isFetching && userStats.isStale);
  const leveledUp = summary.levelAfter > summary.levelBefore;
  const stats: Stat[] = [
    { label: 'Puntos', value: summary.pointsEarned, icon: '⭐', className: 'bg-streak/15' },
    { label: 'Aciertos', value: summary.correctCount, icon: '✅', className: 'bg-success/15' },
    { label: 'Fallos', value: summary.wrongCount, icon: '❌', className: 'bg-error/10' },
    { label: 'Palabras nuevas', value: summary.newWords, icon: '✨', className: 'bg-primary/15' },
  ];
  const upToDate = start.error?.code === StudyErrorCode.NothingToStudy;

  return (
    <section className="flex flex-col gap-6">
      <Card className="flex flex-col items-center gap-2 text-center motion-safe:animate-pop">
        <span aria-hidden="true" className="text-6xl">
          🎉
        </span>
        <h1 className="text-3xl font-extrabold text-primary">¡Sesión completada!</h1>
      </Card>

      {leveledUp && <LevelUpCard level={summary.levelAfter} />}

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

      {summary.dailyBonus > 0 && <DailyBonus bonus={summary.dailyBonus} />}

      <StreakCard
        summary={summary}
        longestStreak={statsLoading ? undefined : userStats.data?.longestStreak}
      />

      <SummaryLevelProgress stats={userStats.data} loading={statsLoading} />

      <Card className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold">Para repasar</h2>
        {summary.missedWords.length === 0 ? (
          <p className="font-semibold text-success">¡No fallaste ninguna palabra!</p>
        ) : (
          <ul aria-label="Palabras falladas" className="flex flex-col gap-2">
            {summary.missedWords.map((word) => (
              <li
                key={word.term}
                className="flex flex-wrap items-baseline gap-x-2 rounded-2xl bg-background px-4 py-2"
              >
                <span lang="en" className="font-extrabold">
                  {word.term}
                </span>
                <span className="text-muted">{word.meaningEs}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {upToDate ? (
        <UpToDate />
      ) : (
        <>
          {start.error && (
            <ErrorState message={start.error.message} onRetry={() => start.mutate()} />
          )}
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <ButtonLink to="/vocabulary" variant="secondary">
              Mi vocabulario
            </ButtonLink>
            <Button onClick={() => start.mutate()} disabled={start.isPending}>
              {start.isPending ? 'Preparando…' : 'Otra sesión'}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
