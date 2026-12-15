import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import type { DashboardPronunciationDto } from './api';

/**
 * Tarjeta del panel: sesiones completadas, ítems excelentes y "Practicar". Sin el bloque
 * `pronunciation` (back anterior al corte 13) solo invita a practicar.
 */
export function PronunciationCard({
  pronunciation,
}: {
  pronunciation: DashboardPronunciationDto | null;
}) {
  return (
    <Card className="@container flex flex-col gap-4 border-accent/40">
      <section aria-labelledby="pronunciation-card-title" className="flex flex-col gap-4">
        <h2 id="pronunciation-card-title" className="text-2xl font-extrabold">
          Pronunciar <span aria-hidden="true">🎤</span>
        </h2>
        <div className="flex flex-col items-center gap-3 text-center @md:flex-row @md:text-left">
          <p className="flex-1 font-semibold text-muted">
            {pronunciation && pronunciation.sessionsCompleted > 0 ? (
              <>
                {pronunciation.sessionsCompleted}{' '}
                {pronunciation.sessionsCompleted === 1 ? 'sesión' : 'sesiones'} ·{' '}
                {pronunciation.excellentTotal}{' '}
                {pronunciation.excellentTotal === 1 ? 'ítem excelente' : 'ítems excelentes'}
              </>
            ) : (
              'Escucha el modelo y dilo en voz alta.'
            )}
          </p>
          <ButtonLink to="/pronunciation" className="w-full text-lg @md:w-auto">
            Practicar
          </ButtonLink>
        </div>
      </section>
    </Card>
  );
}
