import { NewAchievements } from '@/features/achievements/NewAchievements';
import type { AchievementDto } from '@/features/achievements/api';
import { AnswerErrorAlert } from '@/features/study/parts';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import { SpeakButton } from '@/shared/speech/SpeakButton';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import type { ListeningItemDto, ListeningSummaryDto } from './api';
import { useStartListeningSession } from './queries';
import { pointsLabel } from './session-state';

type ListeningSummaryProps = {
  summary: ListeningSummaryDto;
  /** Solo se conocen al completar en esta pantalla; al recargar una sesión terminada no se ven. */
  newAchievements?: AchievementDto[];
  /** Ítems de la sesión, para la lista de lo que se escapó (sin ellos no se muestra). */
  items?: ListeningItemDto[];
};

/** El 70 % se mide sin los saltados ("No lo entendí" no es un fallo). */
function title({ correct, total, perfect, skipped = 0 }: ListeningSummaryDto) {
  if (perfect) return { icon: '🎧', text: '¡Oído perfecto!' };
  if (correct > 0 && correct >= (total - skipped) * 0.7) {
    return { icon: '👂', text: '¡Muy buen oído!' };
  }
  return { icon: '💪', text: '¡Sesión terminada!' };
}

/**
 * Lo que sonó en cada ítem fallado, sin responder (al completar cuenta como fallado) o saltado con
 * "No lo entendí" (este, en neutro: no es un fallo).
 */
function missedItems(items: ListeningItemDto[]) {
  return items
    .filter((item) => !item.answer?.correct)
    .map((item) => ({
      id: item.itemId,
      type: item.type,
      text: item.answer?.expected ?? item.audioText,
      skipped: item.answer?.skipped ?? false,
    }));
}

/**
 * Resumen: aciertos n/10, el desglose entre "elegir lo que oíste" y dictado, puntos (los de los
 * ítems, ya sumados al responder, y aparte el bono de sesión perfecta), logros ganados, lo que se escapó (con 🔊 para oírlo otra vez) y qué hacer.
 */
export function ListeningSummary({ summary, newAchievements = [], items }: ListeningSummaryProps) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const start = useStartListeningSession();
  const again = () => start.mutate();
  const { icon, text } = title(summary);
  const breakdown = [
    {
      key: 'choose',
      icon: '🎯',
      label: 'Elegir lo que oíste',
      value: `${summary.chooseCorrect}/${summary.chooseTotal}`,
    },
    {
      key: 'dictation',
      icon: '✍️',
      label: 'Dictados',
      value: `${summary.dictationCorrect}/${summary.dictationTotal}`,
    },
  ];
  const missed = items ? missedItems(items) : [];
  const skipped = summary.skipped ?? 0;

  return (
    <section aria-labelledby="listening-summary-title" className="flex flex-col gap-6">
      <div className="relative flex flex-col items-center gap-3 overflow-hidden rounded-3xl border-2 border-border bg-surface p-5 pt-8 text-center shadow-sm motion-safe:animate-pop sm:p-6 sm:pt-9">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-2 bg-brand-warm" />
        <span aria-hidden="true" className="text-6xl">
          {icon}
        </span>
        <h1
          id="listening-summary-title"
          ref={headingRef}
          tabIndex={-1}
          className="text-3xl font-extrabold text-primary outline-none"
        >
          {text}
        </h1>
        {summary.perfect && (
          <p className="rounded-full bg-gold-fill/20 px-3 py-1 font-extrabold text-gold">
            <span aria-hidden="true">✨ </span>¡Sesión perfecta!
          </p>
        )}
        <ul aria-label="Aciertos por tipo" className="flex flex-wrap justify-center gap-2">
          {breakdown.map((entry) => (
            <li
              key={entry.key}
              className="rounded-full border-2 border-border px-3 py-1 text-sm font-bold text-muted"
            >
              <span aria-hidden="true">{entry.icon} </span>
              {entry.label}: <span className="font-extrabold text-foreground">{entry.value}</span>
            </li>
          ))}
        </ul>
        {skipped > 0 && (
          <p className="text-sm font-semibold text-muted">
            <span aria-hidden="true">🤷 </span>
            {skipped === 1
              ? '1 audio que no entendiste (no cuenta como fallo)'
              : `${skipped} audios que no entendiste (no cuentan como fallo)`}
          </p>
        )}
      </div>

      <NewAchievements achievements={newAchievements} />

      <dl className="grid grid-cols-2 gap-3">
        <div className="flex flex-col items-center gap-1 rounded-3xl border-2 border-border bg-success/15 p-4 text-center">
          <dt className="text-sm font-bold text-muted">
            <span aria-hidden="true">🎯 </span>Aciertos
          </dt>
          <dd className="text-3xl font-extrabold">
            {summary.correct}/{summary.total}
          </dd>
        </div>
        <div className="flex flex-col items-center gap-1 rounded-3xl border-2 border-border bg-gold-fill/15 p-4 text-center">
          <dt className="text-sm font-bold text-muted">
            <span aria-hidden="true">⭐ </span>Puntos ganados
          </dt>
          <dd className="text-3xl font-extrabold">{summary.pointsAwarded}</dd>
          <dd className="text-sm font-semibold text-muted">
            {pointsLabel(summary.points)} {summary.points === 1 ? 'ganado' : 'ganados'} en los ítems
          </dd>
          {summary.perfectBonus > 0 && (
            <dd className="text-sm font-extrabold text-gold">
              +{summary.perfectBonus} por sesión perfecta
            </dd>
          )}
        </div>
      </dl>

      {missed.length > 0 && (
        <section
          aria-labelledby="listening-missed-title"
          className="flex flex-col gap-3 rounded-3xl border-2 border-border bg-surface p-4 sm:p-5"
        >
          <h2 id="listening-missed-title" className="text-xl font-extrabold">
            Para escuchar otra vez
          </h2>
          <ul aria-label="Lo que se te escapó" className="flex flex-col gap-2">
            {missed.map((entry) => (
              <li
                key={entry.id}
                className={`flex min-w-0 items-center gap-3 rounded-2xl px-3 py-2 ${entry.skipped ? 'bg-primary/10' : 'bg-error/10'}`}
              >
                <SpeakButton text={entry.text} slow={entry.skipped} size="sm" />
                <span lang="en" className="min-w-0 flex-1 text-lg font-bold break-words">
                  {entry.text}
                </span>
                <span className="shrink-0 text-sm font-semibold text-muted">
                  {entry.skipped ? 'No lo entendí' : entry.type === 'choose' ? 'Elegir' : 'Dictado'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {start.error && <AnswerErrorAlert error={start.error} onRetry={again} />}
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <ButtonLink to="/" variant="secondary">
          Volver al panel
        </ButtonLink>
        <Button onClick={again} disabled={start.isPending} className="text-lg">
          {start.isPending ? 'Preparando…' : 'Otra sesión'}
        </Button>
      </div>
    </section>
  );
}
