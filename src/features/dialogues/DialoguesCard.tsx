import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import type { DashboardDialoguesDto } from './api';

/** Tarjeta del panel: el siguiente diálogo recomendado y cuántos van completados. */
export function DialoguesCard({ dialogues }: { dialogues: DashboardDialoguesDto }) {
  const { next, completed, total } = dialogues;
  /** Diálogo del nivel de inglés siguiente. */
  const isChallenge = next?.isChallenge === true;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <Card className="@container flex flex-col gap-4 border-primary/40">
      <section aria-labelledby="dialogues-card-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="dialogues-card-title" className="text-2xl font-extrabold">
            Diálogos <span aria-hidden="true">💬</span>
          </h2>
          <p className="font-bold text-muted">
            {completed}/{total} <span className="sr-only">diálogos completados</span>
            <span aria-hidden="true">completados</span>
          </p>
        </div>
        <div
          role="progressbar"
          aria-label="Diálogos completados"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={completed}
          aria-valuetext={`${completed} de ${total} diálogos`}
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
                {completed === 0 ? 'Empieza por' : 'Siguiente'} · {next.cefrLevel}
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
              to={`/dialogues/${next.slug}`}
              aria-label={`Ir al diálogo: ${next.title}`}
              className="w-full text-lg @md:w-auto"
            >
              Conversar
            </ButtonLink>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 text-center @md:flex-row @md:text-left">
            <p className="flex-1 text-lg font-bold text-success-strong">
              <span aria-hidden="true">🏆 </span>¡Completaste todos los diálogos!
            </p>
            <ButtonLink to="/dialogues" variant="secondary" className="w-full @md:w-auto">
              Ver diálogos
            </ButtonLink>
          </div>
        )}
      </section>
    </Card>
  );
}
