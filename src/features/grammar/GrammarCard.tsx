import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import type { DashboardGrammarDto } from './api';

/** Tarjeta del panel: la próxima lección disponible y cuántas van aprobadas. */
export function GrammarCard({ grammar }: { grammar: DashboardGrammarDto }) {
  const { nextLesson, passed, total } = grammar;
  const percent = total > 0 ? Math.round((passed / total) * 100) : 0;

  return (
    <Card className="@container flex flex-col gap-4 border-primary/40">
      <section aria-labelledby="grammar-card-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="grammar-card-title" className="text-2xl font-extrabold">
            Gramática <span aria-hidden="true">📖</span>
          </h2>
          <p className="font-bold text-muted">
            {passed}/{total} <span className="sr-only">lecciones aprobadas</span>
            <span aria-hidden="true">aprobadas</span>
          </p>
        </div>
        <div
          role="progressbar"
          aria-label="Lecciones aprobadas"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={passed}
          aria-valuetext={`${passed} de ${total} lecciones`}
          className="h-3 overflow-hidden rounded-full bg-border"
        >
          <div
            className="h-full rounded-full bg-brand-cool transition-[width] duration-700 motion-reduce:transition-none"
            style={{ width: `${percent}%` }}
          />
        </div>
        {nextLesson ? (
          <div className="flex flex-col items-center gap-3 text-center @md:flex-row @md:text-left">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="text-sm font-extrabold tracking-wide text-muted uppercase">
                {passed === 0 ? 'Empieza por' : 'Siguiente'} · Lección {nextLesson.order} ·{' '}
                {nextLesson.cefrLevel}
              </p>
              <p className="text-xl font-bold break-words">{nextLesson.title}</p>
            </div>
            <ButtonLink
              to={`/grammar/${nextLesson.slug}`}
              aria-label={`Ir a la lección: ${nextLesson.title}`}
              className="w-full text-lg @md:w-auto"
            >
              {passed === 0 ? 'Empezar' : 'Continuar'}
            </ButtonLink>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 text-center @md:flex-row @md:text-left">
            <p className="flex-1 text-lg font-bold text-success-strong">
              <span aria-hidden="true">🏆 </span>¡Aprobaste todas las lecciones!
            </p>
            <ButtonLink to="/grammar" variant="secondary" className="w-full @md:w-auto">
              Ver lecciones
            </ButtonLink>
          </div>
        )}
      </section>
    </Card>
  );
}
