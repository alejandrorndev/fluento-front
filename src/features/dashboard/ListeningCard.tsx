import type { DashboardListeningDto } from '@/features/listening/api';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';

/**
 * Tarjeta del panel: sesiones de Escuchar completadas, el mejor resultado n/10 y "Practicar". Sin
 * el bloque `listening` (back anterior al corte 12) o sin sesiones, solo invita a practicar.
 */
export function ListeningCard({ listening }: { listening?: DashboardListeningDto | null }) {
  const started = listening != null && listening.sessionsCompleted > 0;

  return (
    <Card className="@container flex flex-col gap-4 border-primary/40">
      <section aria-labelledby="listening-card-title" className="flex flex-col gap-4">
        <h2 id="listening-card-title" className="text-2xl font-extrabold">
          Escuchar <span aria-hidden="true">🎧</span>
        </h2>
        <div className="flex flex-col items-center gap-3 text-center @md:flex-row @md:text-left">
          <p className="flex-1 font-semibold text-muted">
            {started ? (
              <>
                {listening.sessionsCompleted}{' '}
                {listening.sessionsCompleted === 1 ? 'sesión' : 'sesiones'}
                {listening.bestScore !== null && (
                  <>
                    {' '}
                    · Mejor resultado:{' '}
                    <strong className="font-extrabold text-foreground">
                      {listening.bestScore}/10
                    </strong>
                  </>
                )}
              </>
            ) : (
              'Escucha palabras que ya estudiaste y reconócelas sin verlas.'
            )}
          </p>
          <ButtonLink to="/listening" className="w-full text-lg @md:w-auto">
            Practicar
          </ButtonLink>
        </div>
      </section>
    </Card>
  );
}
