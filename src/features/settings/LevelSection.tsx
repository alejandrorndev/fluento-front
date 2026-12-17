import { useId, useState } from 'react';
import { useSession } from '@/features/auth/queries';
import type { MeDto } from '@/features/profile/api';
import { ChangeLevelDialog } from '@/features/profile/ChangeLevelDialog';
import { placementAttemptPath, useOpenPlacementAttempt } from '@/features/placement';
import { CAN_DO, LEVEL_NAMES, levelSourceLabel } from '@/features/profile/levels';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { PLACEMENT_PATH } from '@/shared/level';

/**
 * Ajustes → Nivel: el nivel de inglés, de dónde salió (por defecto, elegido o por el examen) y las
 * acciones "Cambiar nivel" (bajar pide confirmación) y "Hacer el examen" ("Continuar el examen"
 * si hay uno a medias).
 */
export function LevelSection() {
  const titleId = useId();
  const user: MeDto | null = useSession().user;
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const openAttemptId = useOpenPlacementAttempt();
  if (!user) return null;

  const level = user.cefrLevel;
  return (
    <Card role="region" aria-labelledby={titleId} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="text-2xl font-extrabold">
          <span aria-hidden="true">🧭 </span>Nivel de inglés
        </h2>
        <p className="text-muted">
          Decide qué palabras, lecciones e historias te tocan. Puedes cambiarlo cuando quieras.
        </p>
      </div>

      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-3 rounded-2xl bg-background p-4">
        <dt className="text-xs font-extrabold tracking-wide text-muted uppercase">Nivel</dt>
        <dd className="min-w-0 font-bold">
          <span className="text-primary">{level}</span> · {LEVEL_NAMES[level]}
        </dd>
        <dt className="text-xs font-extrabold tracking-wide text-muted uppercase">Origen</dt>
        <dd className="min-w-0 font-bold">
          {levelSourceLabel(user.levelSource, user.levelChosenAt)}
        </dd>
      </dl>
      <p className="font-semibold text-muted">{CAN_DO[level][0]}</p>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          aria-haspopup="dialog"
          onClick={() => {
            setSaved(null);
            setOpen(true);
          }}
        >
          Cambiar nivel
        </Button>
        {openAttemptId ? (
          <ButtonLink to={placementAttemptPath(openAttemptId)} variant="secondary">
            Continuar el examen
          </ButtonLink>
        ) : (
          <ButtonLink to={PLACEMENT_PATH} variant="secondary">
            Hacer el examen
          </ButtonLink>
        )}
      </div>
      <p role="status" className="text-sm font-bold text-success-strong">
        {saved && `¡Listo! Ahora estudias en ${saved}.`}
      </p>

      <ChangeLevelDialog
        open={open}
        onClose={() => setOpen(false)}
        current={level}
        onSaved={setSaved}
      />
    </Card>
  );
}
