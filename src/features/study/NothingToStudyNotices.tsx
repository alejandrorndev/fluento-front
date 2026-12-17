import { LEVEL_SETTINGS_PATH } from '@/shared/level';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { ChallengeLauncher } from './ChallengeLauncher';

type LevelExhaustedNoticeProps = {
  /** Nivel de inglés actual: el reto ofrece palabras del siguiente. */
  currentLevel: string | undefined;
};

/**
 * Ya no quedan palabras nuevas del nivel de inglés del usuario (`level-exhausted`): repasar,
 * probar una sesión reto o subir de nivel.
 */
export function LevelExhaustedNotice({ currentLevel }: LevelExhaustedNoticeProps) {
  return (
    <div className="flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-primary/30 bg-primary/10 p-4 text-center">
      <p className="font-semibold">
        <span aria-hidden="true">🎓 </span>Ya viste todas las palabras de tu nivel de inglés: repasa
        para consolidar, prueba una sesión reto o sube de nivel.
      </p>
      <ChallengeLauncher currentLevel={currentLevel} />
      <ButtonLink to={LEVEL_SETTINGS_PATH} variant="secondary">
        Ver mi nivel
      </ButtonLink>
    </div>
  );
}

/** Ya se hizo la sesión extra del día (`extra-limit`). */
export function ExtraLimitNotice() {
  return (
    <p
      role="status"
      className="w-full rounded-2xl border-2 border-streak/40 bg-streak/10 px-4 py-3 text-center font-semibold"
    >
      <span aria-hidden="true">🌙 </span>Ya hiciste tu extra de hoy; vuelve mañana.
    </p>
  );
}
