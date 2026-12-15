import { useId } from 'react';
import { Link } from 'react-router';
import type { AchievementDto } from './api';

type NewAchievementsProps = {
  achievements: AchievementDto[];
  /** Nivel del título según la pantalla (h2 bajo un h1; h3 en los resultados de Gramática). */
  headingLevel?: 2 | 3;
};

/**
 * Tarjetas de los logros que acaba de ganar una acción (resumen de sesión, fin de partida,
 * resultado de gramática o palabra propia guardada). Sin logros no se muestra nada.
 */
export function NewAchievements({ achievements, headingLevel = 2 }: NewAchievementsProps) {
  const headingId = useId();
  if (achievements.length === 0) return null;
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const title = achievements.length === 1 ? '¡Logro desbloqueado!' : '¡Logros desbloqueados!';

  return (
    <section
      aria-labelledby={headingId}
      className="relative flex flex-col gap-3 overflow-hidden rounded-3xl border-4 border-gold-fill bg-gold-fill/10 p-4 pt-6 motion-safe:animate-level-up sm:p-5 sm:pt-7"
    >
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-2 bg-brand-warm" />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <Heading id={headingId} className="text-xl font-extrabold text-gold">
          <span aria-hidden="true">🏅 </span>
          {title}
        </Heading>
        <Link
          to="/achievements"
          className="rounded-lg font-bold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Ver mis logros <span aria-hidden="true">→</span>
        </Link>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {achievements.map((achievement) => (
          <li
            key={achievement.code}
            className="flex items-center gap-3 rounded-2xl border-2 border-gold-fill/60 bg-surface p-3"
          >
            <span
              aria-hidden="true"
              className="flex size-14 shrink-0 items-center justify-center rounded-full bg-gold-fill/20 text-3xl ring-2 ring-gold-fill/70 motion-safe:animate-float-up"
            >
              {achievement.icon}
            </span>
            <div className="flex min-w-0 flex-col">
              <p className="font-extrabold break-words">{achievement.name}</p>
              <p className="text-sm text-muted">{achievement.description}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
