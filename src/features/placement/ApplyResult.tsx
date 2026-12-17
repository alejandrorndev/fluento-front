import { useState } from 'react';
import { useMe } from '@/features/auth/queries';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { lowerLevelPauseText } from '@/features/profile/levels';
import { PlacementErrorCode, type PlacementApplied, type PlacementResultDto } from './api';
import { useApplyPlacement } from './queries';

type ApplyResultProps = {
  attemptId: string;
  result: PlacementResultDto;
  /** Lo que ya se decidió con este resultado (al volver a un examen terminado). */
  applied?: PlacementApplied | null;
};

type Outcome = { accepted: boolean; level: string };

/**
 * Qué hacer con el resultado según `suggestion`:
 * - `raise` / `lower`: "Cambiar mi nivel a X" o "Mantener mi nivel" (al bajar, quedarse es lo
 *   propuesto y se avisa de la pausa);
 * - `same`: "Confirmar" (también llama a `apply`, que deja el nivel como elegido);
 * - en la bienvenida (aún sin nivel elegido): un solo botón, "Empezar en X".
 */
export function ApplyResult({ attemptId, result, applied = null }: ApplyResultProps) {
  const me = useMe();
  const apply = useApplyPlacement();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const current = me.cefrLevel;
  const target = result.level;

  const send = (accept: boolean) => {
    apply.mutate(
      { attemptId, accept },
      { onSuccess: (updated) => setOutcome({ accepted: accept, level: updated.cefrLevel }) },
    );
  };

  if (outcome || applied || apply.error?.code === PlacementErrorCode.AlreadyApplied) {
    const text = outcome
      ? outcome.accepted
        ? `Listo: tu nivel de inglés es ${outcome.level}.`
        : `Mantienes tu nivel de inglés (${outcome.level}).`
      : applied === 'accepted'
        ? `Ya aceptaste este resultado. Tu nivel de inglés es ${current}.`
        : applied === 'declined'
          ? `Ya decidiste mantener tu nivel de inglés (${current}).`
          : 'Este resultado ya se había aplicado.';
    return (
      <Card role="status" className="flex flex-col items-center gap-4 text-center">
        <p className="text-lg font-bold">{text}</p>
        <ButtonLink to="/">Ir al inicio</ButtonLink>
      </Card>
    );
  }

  const pending = apply.isPending;
  const error = apply.error ? (
    <p role="alert" className="rounded-2xl bg-error/10 px-4 py-3 font-semibold text-error">
      {apply.error.message}
    </p>
  ) : null;

  if (!me.levelChosen) {
    return (
      <Card className="flex flex-col gap-4">
        <p className="text-lg font-bold">Te proponemos empezar en el nivel de inglés {target}.</p>
        {error}
        <Button onClick={() => send(true)} disabled={pending}>
          Empezar en {target}
        </Button>
      </Card>
    );
  }

  if (result.suggestion === 'same') {
    return (
      <Card className="flex flex-col gap-4">
        <p className="text-lg font-bold">Tu nivel de inglés actual ({current}) es el adecuado.</p>
        {error}
        <Button onClick={() => send(true)} disabled={pending}>
          Confirmar
        </Button>
      </Card>
    );
  }

  const lowering = result.suggestion === 'lower';
  return (
    <Card className="flex flex-col gap-4">
      <p className="text-lg font-bold">
        {lowering
          ? `Tu resultado es ${target}. ¿Quieres bajar a ${target} para afianzar la base?`
          : `¿Quieres pasar del nivel de inglés ${current} a ${target}?`}
      </p>
      {lowering && (
        <p className="rounded-2xl bg-streak/15 px-4 py-3 font-semibold">
          {lowerLevelPauseText(target)} Tus puntos, tu racha y tus logros no cambian.
        </p>
      )}
      {error}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          variant={lowering ? 'secondary' : 'primary'}
          onClick={() => send(true)}
          disabled={pending}
        >
          Cambiar mi nivel a {target}
        </Button>
        <Button
          variant={lowering ? 'primary' : 'secondary'}
          onClick={() => send(false)}
          disabled={pending}
        >
          Mantener mi nivel
        </Button>
      </div>
    </Card>
  );
}
