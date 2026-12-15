import { NewAchievements } from '@/features/achievements/NewAchievements';
import type { AchievementDto } from '@/features/achievements/api';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import type { DialogueRunSummaryDto } from './api';
import { pointsLabel, qualityInfo } from './labels';
import { Stars } from './Stars';

type DialogueSummaryProps = {
  summary: DialogueRunSummaryDto;
  newAchievements: AchievementDto[];
  repeating: boolean;
  onRepeat: () => void;
};

const titles = ['¡Diálogo completado!', '¡Diálogo completado!', '¡Muy bien!', '¡Perfecto!'];

/**
 * Resumen al terminar: estrellas (aparecen una a una si se permiten animaciones), puntos (los de
 * los turnos, ya sumados en cada turno, y aparte el bono de completarlo),
 * cuántas respuestas fueron mejores, aceptables o no adecuadas, logros ganados y qué hacer ahora.
 */
export function DialogueSummary({
  summary,
  newAchievements,
  repeating,
  onRepeat,
}: DialogueSummaryProps) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const total = summary.points + summary.bonus;
  const counts = [
    { quality: 'best', value: summary.bestCount },
    { quality: 'ok', value: summary.okCount },
    { quality: 'wrong', value: summary.wrongCount },
  ] as const;

  return (
    <section aria-labelledby="dialogue-summary-title" className="@container flex flex-col gap-6">
      <div className="relative flex flex-col items-center gap-3 overflow-hidden rounded-3xl border-2 border-border bg-surface p-5 pt-8 text-center shadow-sm sm:p-6 sm:pt-9">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-2 bg-brand-warm" />
        <Stars
          count={summary.stars}
          size="size-14 sm:size-16"
          animated
          label={`Ganaste ${summary.stars} de 3 estrellas`}
        />
        <h2
          id="dialogue-summary-title"
          ref={headingRef}
          tabIndex={-1}
          className="text-3xl font-extrabold text-primary outline-none"
        >
          {titles[summary.stars] ?? titles[0]}
        </h2>
        <p className="font-semibold text-muted">
          {summary.turns} {summary.turns === 1 ? 'turno' : 'turnos'}
          {summary.bestStars > summary.stars
            ? ` · Tu mejor resultado sigue en ${summary.bestStars} estrellas.`
            : summary.firstCompletion
              ? ' · ¡Primera vez que lo completas!'
              : ''}
        </p>
      </div>

      <NewAchievements achievements={newAchievements} headingLevel={3} />

      <dl className="grid grid-cols-3 gap-3">
        <div className="col-span-3 flex flex-col items-center gap-1 rounded-3xl border-2 border-border bg-gold-fill/15 p-4 text-center">
          <dt className="text-sm font-bold text-muted">
            <span aria-hidden="true">⭐ </span>Puntos ganados
          </dt>
          <dd className="text-4xl font-extrabold">{total}</dd>
          <dd className="text-sm font-semibold text-muted">
            {pointsLabel(summary.points)} {summary.points === 1 ? 'ganado' : 'ganados'} en los
            turnos
          </dd>
          {summary.bonus > 0 && (
            <dd className="text-sm font-extrabold text-gold">
              +{summary.bonus} de bono por completarlo la primera vez
            </dd>
          )}
        </div>
        {counts.map(({ quality, value }) => (
          <div
            key={quality}
            className={`flex min-w-0 flex-col items-center justify-between gap-1 rounded-3xl border-2 p-3 text-center ${qualityInfo[quality].box}`}
          >
            <dt className="text-xs font-bold break-words text-muted @md:text-sm">
              <span aria-hidden="true" className="block text-xl">
                {qualityInfo[quality].icon}
              </span>
              {qualityInfo[quality].short}
            </dt>
            <dd className="text-3xl font-extrabold">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <ButtonLink to="/dialogues" variant="secondary">
          Más diálogos
        </ButtonLink>
        <Button onClick={onRepeat} disabled={repeating} className="text-lg">
          {repeating ? 'Preparando…' : 'Repetir'}
        </Button>
      </div>
    </section>
  );
}
