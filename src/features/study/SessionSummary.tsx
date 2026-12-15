import { NewAchievements } from '@/features/achievements/NewAchievements';
import { useDashboard } from '@/features/dashboard/queries';
import { useStats } from '@/features/gamification/queries';
import { useTopics } from '@/features/vocabulary/queries';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ErrorState } from '@/shared/ui/ErrorState';
import { StudyErrorCode, type SessionSummaryDto } from './api';
import { AllWordsLearned, ExtraSessionNote } from './LearnMore';
import { useStartSession } from './queries';
import { LevelUpCard, StreakCard, SummaryLevelProgress } from './SummaryGameCards';

type Stat = { label: string; value: number; icon: string; className: string };

type SessionSummaryProps = {
  summary: SessionSummaryDto;
  /** Tema de la sesión terminada: la sesión extra sigue con el mismo. */
  topicId: string | null;
};

/**
 * Resumen de una sesión completada: puntos ganados, logros, racha, nivel y palabras falladas.
 * Desde el corte 5.1 los puntos, la racha y el bono diario se ganan al responder (el bono y la racha
 * se avisan entonces con un toast): el resumen los recuerda, no los presenta como premio del cierre.
 */
export function SessionSummary({ summary, topicId }: SessionSummaryProps) {
  const userStats = useStats();
  // Recién invalidada (al completar) se espera a la versión nueva.
  const statsLoading = userStats.isPending || (userStats.isFetching && userStats.isStale);
  const leveledUp = summary.levelAfter > summary.levelBefore;
  const stats: Stat[] = [
    {
      label: 'Puntos ganados',
      value: summary.pointsEarned,
      icon: '⭐',
      className: 'bg-gold-fill/15',
    },
    { label: 'Aciertos', value: summary.correctCount, icon: '✅', className: 'bg-success/15' },
    { label: 'Fallos', value: summary.wrongCount, icon: '❌', className: 'bg-error/10' },
    { label: 'Palabras nuevas', value: summary.newWords, icon: '✨', className: 'bg-primary/15' },
  ];

  return (
    <section className="@container flex flex-col gap-6">
      <Card className="relative flex flex-col items-center gap-2 overflow-hidden pt-8 text-center motion-safe:animate-pop">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-2 bg-brand-warm" />
        <span aria-hidden="true" className="text-6xl">
          🎉
        </span>
        <h1 className="text-3xl font-extrabold text-primary">¡Sesión completada!</h1>
      </Card>

      {leveledUp && <LevelUpCard level={summary.levelAfter} />}

      <NewAchievements achievements={summary.newAchievements ?? []} />

      <dl className="grid grid-cols-2 gap-3 @xl:grid-cols-4">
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

      <div className="grid gap-6 @2xl:grid-cols-2 @2xl:items-stretch">
        <StreakCard streak={summary.streakAfter} />
        <SummaryLevelProgress stats={userStats.data} loading={statsLoading} />
      </div>

      <Card className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold">Para repasar</h2>
        {summary.missedWords.length === 0 ? (
          <p className="font-semibold text-success-strong">¡No fallaste ninguna palabra!</p>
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

      <KeepLearning topicId={topicId} />
    </section>
  );
}

/**
 * Seguir aprendiendo: una sesión extra con el tema de la que terminó. Si el tema se agotó, el botón
 * sigue con todos los temas; si no quedan palabras nunca vistas, lo celebra.
 */
function KeepLearning({ topicId }: { topicId: string | null }) {
  const start = useStartSession();
  const dashboard = useDashboard();
  const topics = useTopics();
  // Recién invalidado (al completar) solo se cree el dato nuevo.
  const unseenWords =
    dashboard.isFetching && dashboard.isStale ? undefined : dashboard.data?.today.unseenWords;
  const failedTopicId = start.variables?.topicId;
  const nothingToStudy = start.error?.code === StudyErrorCode.NothingToStudy;
  const topicExhausted = nothingToStudy && failedTopicId !== undefined;
  const otherError = start.error && !nothingToStudy ? start.error : null;
  const failedTopicName = topics.data?.find((topic) => topic.id === failedTopicId)?.name;

  if (unseenWords === 0 || (nothingToStudy && failedTopicId === undefined)) {
    return <AllWordsLearned showVocabularyLink />;
  }

  const nextTopicId = topicExhausted ? undefined : (topicId ?? undefined);
  const learnMore = () => start.mutate({ topicId: nextTopicId, mode: 'extra' });

  return (
    <div className="flex flex-col gap-3">
      {topicExhausted && (
        <p
          role="status"
          className="rounded-2xl border-2 border-streak/40 bg-streak/10 px-4 py-3 font-semibold"
        >
          <span aria-hidden="true">🌙 </span>
          {failedTopicName ? `En «${failedTopicName}»` : 'En ese tema'} ya aprendiste todas las
          palabras. Puedes seguir con palabras de todos los temas.
        </p>
      )}
      {otherError && <ErrorState message={otherError.message} onRetry={learnMore} />}
      <ExtraSessionNote />
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <ButtonLink to="/" variant="secondary">
          Volver al inicio
        </ButtonLink>
        <Button onClick={learnMore} disabled={start.isPending}>
          {start.isPending
            ? 'Preparando…'
            : topicExhausted
              ? 'Aprender de todos los temas'
              : 'Aprender 10 palabras más'}
        </Button>
      </div>
    </div>
  );
}
