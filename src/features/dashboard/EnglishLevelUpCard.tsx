import { useQueryClient } from '@tanstack/react-query';
import { useUpdateLevel } from '@/features/profile/queries';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { PLACEMENT_PATH } from '@/shared/level';
import type { DashboardLevelUpDto } from './api';
import { hideLevelUp, useDismissLevelUp } from './queries';

type EnglishLevelUpCardProps = {
  levelUp: DashboardLevelUpDto;
  /** Nivel de inglés actual, para la explicación. */
  currentLevel: string;
};

/**
 * El usuario domina su nivel de inglés (`dashboard.levelUp`): propone subir al siguiente, hacer el
 * examen de nivel o dejarlo para después ("Ahora no"). No confundir con `LevelUpCard` del resumen de
 * la sesión (`study/SummaryGameCards`), que celebra el nivel de juego por puntos.
 */
export function EnglishLevelUpCard({ levelUp, currentLevel }: EnglishLevelUpCardProps) {
  const queryClient = useQueryClient();
  const update = useUpdateLevel();
  const dismiss = useDismissLevelUp();
  const { nextLevel } = levelUp;

  const raise = () =>
    update.mutate(nextLevel, {
      onSuccess: () => hideLevelUp(queryClient),
    });

  return (
    <Card className="@container flex flex-col gap-4 border-success/50 motion-safe:animate-pop">
      <section aria-labelledby="level-up-title" className="flex flex-col gap-4">
        <div className="flex flex-col items-center gap-3 text-center @lg:flex-row @lg:text-left">
          <span aria-hidden="true" className="text-5xl">
            🎉
          </span>
          <div className="flex flex-1 flex-col gap-1">
            <h2 id="level-up-title" className="text-xl font-extrabold">
              ¿Pasar a nivel de inglés {nextLevel}?
            </h2>
            <p className="text-muted">
              Dominaste las palabras de tu nivel de inglés ({currentLevel}). Sube a {nextLevel} o
              haz el examen de nivel para comprobarlo.
            </p>
          </div>
        </div>
        {update.error && (
          <p role="alert" className="font-semibold text-error">
            {update.error.message}
          </p>
        )}
        <div className="flex flex-col gap-2 @md:flex-row @md:flex-wrap @md:justify-end">
          <Button onClick={raise} disabled={update.isPending} className="w-full @md:w-auto">
            {update.isPending ? 'Guardando…' : `Subir a ${nextLevel}`}
          </Button>
          <ButtonLink to={PLACEMENT_PATH} variant="secondary" className="w-full @md:w-auto">
            Hacer el examen
          </ButtonLink>
          <button
            type="button"
            onClick={() => dismiss.mutate()}
            disabled={update.isPending}
            className="min-h-11 w-full rounded-2xl px-4 font-bold text-muted underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 @md:w-auto"
          >
            Ahora no
          </button>
        </div>
      </section>
    </Card>
  );
}
