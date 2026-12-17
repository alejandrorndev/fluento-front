import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import { Card } from '@/shared/ui/Card';
import type { PlacementResultDto } from './api';
import { LEVEL_CAN_DO, SKILL_LABELS } from './descriptors';
import { percentOf } from './placement-state';

type Bar = { key: string; label: string; correct: number; asked: number };

function ScoreBars({ title, bars }: { title: string; bars: Bar[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-lg font-bold">{title}</h3>
      <ul className="flex flex-col gap-3">
        {bars.map((bar) => {
          const percent = percentOf(bar.correct, bar.asked);
          return (
            <li key={bar.key} className="flex flex-col gap-1">
              <p className="flex justify-between gap-2 font-semibold">
                <span>{bar.label}</span>
                <span className="text-muted">
                  {bar.correct} de {bar.asked} ({percent} %)
                </span>
              </p>
              <div aria-hidden="true" className="h-3 overflow-hidden rounded-full bg-border">
                <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Resultado: nivel con su "Puedo…" (anunciado en `aria-live`) y desglose por nivel y habilidad. */
export function PlacementResult({ result }: { result: PlacementResultDto }) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const levelLabel = result.label;

  return (
    <Card className="flex flex-col gap-6 motion-safe:animate-pop">
      <div aria-live="polite" className="flex flex-col items-center gap-2 text-center">
        <span aria-hidden="true" className="text-5xl">
          🎯
        </span>
        <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold outline-none">
          Tu nivel de inglés estimado: <span className="text-primary">{levelLabel}</span>
        </h2>
        <p className="font-semibold">{LEVEL_CAN_DO[result.level]}</p>
        {result.level === 'A1' && !result.capped && (
          <p className="text-muted">Empieza desde lo básico: avanzarás rápido.</p>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <ScoreBars
          title="Por nivel"
          bars={result.perLevel.map((score) => ({
            ...score,
            key: score.level,
            label: score.level,
          }))}
        />
        <ScoreBars
          title="Por habilidad"
          bars={result.perSkill
            .filter((score) => score.asked > 0)
            .map((score) => ({ ...score, key: score.skill, label: SKILL_LABELS[score.skill] }))}
        />
      </div>

      <div className="flex flex-col gap-1 text-sm text-muted">
        <p>Es una estimación: no mide hablar ni escribir.</p>
        {!result.listeningIncluded && <p>Este resultado no incluye comprensión auditiva.</p>}
      </div>
    </Card>
  );
}
