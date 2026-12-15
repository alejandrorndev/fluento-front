import { NewAchievements } from '@/features/achievements/NewAchievements';
import type { AchievementDto } from '@/features/achievements/api';
import { AnswerErrorAlert } from '@/features/study/parts';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import type { PronunciationItemDto, PronunciationSummaryDto } from './api';
import { kindLabels, pointsLabel, qualityInfo } from './labels';
import { useStartPronunciationSession } from './queries';
import { itemPoints } from './session-state';

type PronunciationSummaryProps = {
  items: PronunciationItemDto[];
  summary: PronunciationSummaryDto;
  /** Solo se conocen al terminar en esta pantalla; al recargar una sesión terminada no se muestran. */
  newAchievements?: AchievementDto[];
};

/**
 * Resumen: cada ítem con su mejor calidad (🟢 🟡 🔴, ⏭️ si se saltó) y sus puntos, el total, el aviso
 * del tope diario, los logros ganados, "Otra práctica" y "Volver al panel".
 */
export function PronunciationSummary({
  items,
  summary,
  newAchievements = [],
}: PronunciationSummaryProps) {
  const start = useStartPronunciationSession();
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const again = () => start.mutate();

  return (
    <section aria-labelledby="pronunciation-summary-title" className="flex flex-col gap-6">
      <div className="relative flex flex-col items-center gap-2 overflow-hidden rounded-3xl border-2 border-border bg-surface p-5 pt-8 text-center shadow-sm motion-safe:animate-pop sm:p-6 sm:pt-9">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-2 bg-brand-warm" />
        <span aria-hidden="true" className="text-6xl">
          🗣️
        </span>
        <h1
          id="pronunciation-summary-title"
          ref={headingRef}
          tabIndex={-1}
          className="text-3xl font-extrabold text-primary outline-none"
        >
          ¡Sesión terminada!
        </h1>
        <p className="font-semibold text-muted">
          {summary.excellent} de {items.length} con pronunciación excelente
        </p>
      </div>

      <NewAchievements achievements={newAchievements} />

      <div className="flex flex-col items-center gap-1 rounded-3xl border-2 border-border bg-gold-fill/15 p-4 text-center">
        <p className="text-sm font-bold text-muted">
          <span aria-hidden="true">⭐ </span>Puntos ganados
        </p>
        <p className="text-3xl font-extrabold">{summary.pointsAwarded}</p>
        {summary.pointsEarned > summary.pointsAwarded && (
          <p className="text-sm font-semibold text-muted">
            de {summary.pointsEarned} conseguidos en la sesión
          </p>
        )}
        <p className="text-sm font-semibold text-muted">Sumados en cada intento.</p>
      </div>

      {summary.capReached && (
        <p
          role="note"
          className="rounded-2xl border-2 border-streak/60 bg-streak/10 p-4 font-semibold"
        >
          <span aria-hidden="true">⏳ </span>Llegaste al tope diario de puntos de pronunciación (
          {summary.dailyPointsCap}). Puedes seguir practicando.
        </p>
      )}

      <section aria-labelledby="pronunciation-items-title" className="flex flex-col gap-3">
        <h2 id="pronunciation-items-title" className="text-xl font-extrabold">
          Tus ítems
        </h2>
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <SummaryRow key={item.itemId} item={item} />
          ))}
        </ul>
      </section>

      {start.error && <AnswerErrorAlert error={start.error} onRetry={again} />}
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <ButtonLink to="/" variant="secondary">
          Volver al panel
        </ButtonLink>
        <Button onClick={again} disabled={start.isPending} className="text-lg">
          {start.isPending ? 'Preparando…' : 'Otra práctica'}
        </Button>
      </div>
    </section>
  );
}

function SummaryRow({ item }: { item: PronunciationItemDto }) {
  const info = item.bestQuality ? qualityInfo[item.bestQuality] : null;
  const verdict = info ? info.short : item.skipped ? 'Saltado' : 'Sin intentos';
  const points = itemPoints(item);

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border-2 border-border bg-surface p-3">
      <span aria-hidden="true" className="text-xl">
        {info?.icon ?? (item.skipped ? '⏭️' : '⚪')}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <p lang="en" className="font-bold break-words">
          {item.textEn}
        </p>
        <p className="text-sm text-muted">
          {kindLabels[item.kind]} · {verdict}
        </p>
      </div>
      <p className={`font-extrabold ${points > 0 ? 'text-success-strong' : 'text-muted'}`}>
        +{pointsLabel(points)}
      </p>
    </li>
  );
}
