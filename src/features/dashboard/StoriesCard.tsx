import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import type { DashboardStoriesDto } from '@/features/stories/api';

/** Tarjeta del panel: finales descubiertos entre todas las historias y la siguiente para leer. */
export function StoriesCard({ stories }: { stories: DashboardStoriesDto }) {
  const { next, endingsFound, endingsTotal } = stories;
  /** Historia del nivel de inglés siguiente. */
  const isChallenge = next?.isChallenge === true;
  const percent = endingsTotal > 0 ? Math.round((endingsFound / endingsTotal) * 100) : 0;

  return (
    <Card className="@container flex flex-col gap-4 border-primary/40">
      <section aria-labelledby="stories-card-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="stories-card-title" className="text-2xl font-extrabold">
            Historias <span aria-hidden="true">📚</span>
          </h2>
          <p className="font-bold text-muted">
            {endingsFound}/{endingsTotal} <span className="sr-only">finales descubiertos</span>
            <span aria-hidden="true">finales</span>
          </p>
        </div>
        <div
          role="progressbar"
          aria-label="Finales descubiertos"
          aria-valuemin={0}
          aria-valuemax={endingsTotal}
          aria-valuenow={endingsFound}
          aria-valuetext={`${endingsFound} de ${endingsTotal} finales`}
          className="h-3 overflow-hidden rounded-full bg-border"
        >
          <div
            className="h-full rounded-full bg-brand-warm transition-[width] duration-700 motion-reduce:transition-none"
            style={{ width: `${percent}%` }}
          />
        </div>
        {next ? (
          <div className="flex flex-col items-center gap-3 text-center @md:flex-row @md:text-left">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="text-sm font-extrabold tracking-wide text-muted uppercase">
                {endingsFound === 0 ? 'Empieza por' : 'Siguiente'}
                {isChallenge && (
                  <>
                    {' · '}
                    <span className="text-foreground">
                      <span aria-hidden="true">🔥 </span>Reto
                    </span>
                  </>
                )}
              </p>
              <p className="text-xl font-bold break-words">{next.title}</p>
            </div>
            <ButtonLink
              to={`/stories/${next.slug}`}
              aria-label={`Leer la historia: ${next.title}`}
              className="w-full text-lg @md:w-auto"
            >
              Leer
            </ButtonLink>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 text-center @md:flex-row @md:text-left">
            <p
              className={`flex-1 text-lg font-bold ${endingsTotal > 0 ? 'text-success-strong' : 'text-muted'}`}
            >
              {endingsTotal > 0 ? (
                <>
                  <span aria-hidden="true">🗝️ </span>¡Descubriste todos los finales!
                </>
              ) : (
                'Pronto habrá historias para leer.'
              )}
            </p>
            <ButtonLink to="/stories" variant="secondary" className="w-full @md:w-auto">
              Ver historias
            </ButtonLink>
          </div>
        )}
      </section>
    </Card>
  );
}
