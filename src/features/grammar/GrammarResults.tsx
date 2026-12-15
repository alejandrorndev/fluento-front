import { NewAchievements } from '@/features/achievements/NewAchievements';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import type { GrammarAttemptDto, GrammarAttemptResultDto, GrammarExerciseDto } from './api';
import { PASS_PERCENT, percentOf } from './practice-state';

type GrammarResultsProps = {
  attempt: GrammarAttemptDto;
  result: GrammarAttemptResultDto;
  /** Lección siguiente si ya está abierta (la recién desbloqueada o una aprobada antes). */
  nextLesson: { slug: string; title: string } | null;
  repeating: boolean;
  onRepeat: () => void;
};

/**
 * Resultado del intento: puntaje, aprobado o no, puntos, desbloqueo, logros ganados y el detalle de
 * cada ejercicio.
 */
export function GrammarResults({
  attempt,
  result,
  nextLesson,
  repeating,
  onRepeat,
}: GrammarResultsProps) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const percent = percentOf(result.score, result.total);
  const exercisesById = new Map(
    attempt.exercises.map((exercise) => [exercise.exerciseId, exercise]),
  );
  const stats = [
    {
      label: 'Aciertos',
      value: `${result.score}/${result.total}`,
      icon: '🎯',
      className: 'bg-success/15',
    },
    {
      // Todo el intento (aciertos, ya sumados al responder, + bono); no solo lo de este cierre.
      label: 'Puntos ganados',
      value: result.attemptPoints,
      icon: '⭐',
      className: 'bg-gold-fill/15',
    },
    {
      label: 'Tu mejor puntaje',
      value: `${result.bestScore}/${result.total}`,
      icon: '🏆',
      // En angosto ocupa la fila entera bajo las otras dos.
      className: 'col-span-2 bg-primary/10 @md:col-span-1',
    },
  ];

  return (
    <section className="@container flex flex-col gap-6">
      <Card className="relative flex flex-col items-center gap-2 overflow-hidden pt-8 text-center motion-safe:animate-pop">
        <div
          aria-hidden="true"
          className={`absolute inset-x-0 top-0 h-2 ${result.passed ? 'bg-brand-warm' : 'bg-border'}`}
        />
        <span aria-hidden="true" className="text-6xl">
          {result.passed ? '🎉' : '💪'}
        </span>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-3xl font-extrabold text-primary outline-none"
        >
          {result.passed ? '¡Lección aprobada!' : 'Aún no la apruebas'}
        </h2>
        <p className="font-semibold text-muted">
          {result.passed
            ? `Sacaste ${percent} %.${result.firstPass ? ' ¡Primera vez que la apruebas!' : ''}`
            : `Sacaste ${percent} %. Necesitas ${PASS_PERCENT} % para aprobar. Repasa la explicación y vuelve a intentarlo.`}
        </p>
      </Card>

      {result.unlockedLesson && (
        <Card
          role="status"
          className="flex flex-col items-center gap-1 border-4 border-gold-fill bg-gold-fill/15 text-center motion-safe:animate-level-up"
        >
          <p className="text-xl font-extrabold text-gold">
            <span aria-hidden="true">🔓 </span>Desbloqueaste: {result.unlockedLesson.title}
          </p>
        </Card>
      )}

      {/* El título del resultado es un h2: los logros van con h3. */}
      <NewAchievements achievements={result.newAchievements ?? []} headingLevel={3} />

      <dl className="grid grid-cols-2 gap-3 @md:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className={`flex flex-col items-center justify-between gap-1 rounded-3xl border-2 border-border p-4 text-center ${stat.className}`}
          >
            <dt className="text-sm font-bold text-muted">
              <span aria-hidden="true">{stat.icon} </span>
              {stat.label}
            </dt>
            <dd className="text-3xl font-extrabold text-foreground">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <Card className="flex flex-col gap-3">
        <h3 className="text-xl font-extrabold">Tus respuestas</h3>
        <ol aria-label="Detalle de los ejercicios" className="flex flex-col gap-3">
          {result.results.map((item, index) => {
            const exercise = exercisesById.get(item.exerciseId);
            return (
              <li
                key={item.exerciseId}
                aria-label={`Ejercicio ${index + 1}: ${item.correct ? 'correcto' : 'incorrecto'}`}
                className={`flex flex-col gap-1 rounded-2xl border-l-4 px-4 py-3 ${
                  item.correct ? 'border-success bg-success/10' : 'border-error bg-error/10'
                }`}
              >
                <p className="flex items-start gap-2 font-bold">
                  <span aria-hidden="true">{item.correct ? '✅' : '❌'}</span>
                  <span
                    lang={item.type === 'choice' ? 'en' : undefined}
                    className="min-w-0 break-words"
                  >
                    {index + 1}. {exercise ? promptOf(exercise) : ''}
                  </span>
                </p>
                <p className="break-words">
                  <span className="font-semibold text-muted">Tu respuesta: </span>
                  <span lang="en" className={item.correct ? 'font-bold' : 'font-bold line-through'}>
                    {item.answerGiven || '—'}
                  </span>
                </p>
                {!item.correct && (
                  <p className="break-words">
                    <span className="font-semibold text-muted">Correcta: </span>
                    <span lang="en" className="font-extrabold text-success-strong">
                      {item.correctAnswer}
                    </span>
                  </p>
                )}
                {!item.correct && item.explanationEs && (
                  <p className="text-sm">
                    <span aria-hidden="true">💡 </span>
                    {item.explanationEs}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-end">
        <ButtonLink to="/grammar" variant="secondary">
          Todas las lecciones
        </ButtonLink>
        <Button
          variant={nextLesson ? 'secondary' : 'primary'}
          onClick={onRepeat}
          disabled={repeating}
        >
          {repeating ? 'Preparando…' : 'Repetir'}
        </Button>
        {nextLesson && (
          <ButtonLink to={`/grammar/${nextLesson.slug}`} className="text-lg">
            Siguiente lección <span aria-hidden="true">→</span>
          </ButtonLink>
        )}
      </div>
    </section>
  );
}

function promptOf(exercise: GrammarExerciseDto): string {
  return exercise.type === 'choice' ? exercise.promptEn : exercise.promptEs;
}
