import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import type { NothingToStudyReason } from './api';
import { ChallengeLauncher } from './ChallengeLauncher';
import { LearnMore } from './LearnMore';
import { ExtraLimitNotice, LevelExhaustedNotice } from './NothingToStudyNotices';

type UpToDateProps = {
  /** Palabras nunca vistas, del panel; sin dato se ofrece la sesión extra igual. */
  unseenWords?: number;
  /** Motivo del `NOTHING_TO_STUDY` (`details.reason`); sin él, `up-to-date`. */
  reason?: NothingToStudyReason;
  /** Nivel de inglés actual, para la sesión reto del siguiente. */
  currentLevel?: string;
};

/**
 * Sin repasos ni palabras nuevas para hoy (`NOTHING_TO_STUDY`). Según el motivo: al día (ofrece una
 * sesión extra y la sesión reto), nivel agotado (repasar, reto o subir de nivel) o extra ya hecha.
 */
export function UpToDate({ unseenWords, reason = 'up-to-date', currentLevel }: UpToDateProps) {
  return (
    <Card className="flex flex-col items-center gap-4 text-center motion-safe:animate-pop">
      <span aria-hidden="true" className="text-6xl">
        🏆
      </span>
      <h2 className="text-2xl font-extrabold text-success-strong">¡Estás al día!</h2>
      {reason === 'level-exhausted' ? (
        <LevelExhaustedNotice currentLevel={currentLevel} />
      ) : reason === 'extra-limit' ? (
        <>
          <ExtraLimitNotice />
          <ChallengeLauncher currentLevel={currentLevel} />
        </>
      ) : (
        <>
          <p className="text-muted">No tienes repasos pendientes ni palabras nuevas por hoy.</p>
          <LearnMore unseenWords={unseenWords} currentLevel={currentLevel} />
          <ChallengeLauncher currentLevel={currentLevel} />
        </>
      )}
      <ButtonLink to="/vocabulary" variant="secondary">
        Mi vocabulario
      </ButtonLink>
    </Card>
  );
}
