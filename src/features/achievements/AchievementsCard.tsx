import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import type { AchievementItemDto, DashboardAchievementsDto } from './api';
import { useAchievements } from './queries';

/** Cuántos íconos de los últimos desbloqueados se ven en la tarjeta. */
const RECENT_COUNT = 4;

/** Los últimos desbloqueados, del más reciente al más antiguo. */
function recentUnlocked(items: AchievementItemDto[]): AchievementItemDto[] {
  return items
    .filter((item) => item.unlockedAt !== null)
    .sort((a, b) => (b.unlockedAt ?? '').localeCompare(a.unlockedAt ?? ''))
    .slice(0, RECENT_COUNT);
}

/**
 * Tarjeta del panel: "🏅 7/20 logros" (con el `total` de la API), la barra y, si la lista ya está a mano, los íconos de los
 * últimos desbloqueados. Enlaza a `/achievements`.
 */
export function AchievementsCard({ summary }: { summary: DashboardAchievementsDto }) {
  const achievements = useAchievements();
  const recent = achievements.data ? recentUnlocked(achievements.data.items) : [];
  const { unlocked, total } = summary;
  const percent = total > 0 ? Math.round((unlocked / total) * 100) : 0;

  return (
    <Card className="@container flex flex-col gap-3 border-gold-fill/60">
      <section aria-labelledby="achievements-card-title" className="flex flex-col gap-3">
        <h2 id="achievements-card-title" className="text-2xl font-extrabold">
          Logros
        </h2>
        <p className="text-lg font-extrabold">
          <span aria-hidden="true">🏅 </span>
          {unlocked}/{total} logros
        </p>
        <div
          role="progressbar"
          aria-label="Logros desbloqueados"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={unlocked}
          aria-valuetext={`${unlocked} de ${total} logros`}
          className="h-3 overflow-hidden rounded-full bg-border"
        >
          <div
            className="h-full rounded-full bg-brand-warm transition-[width] duration-700 motion-reduce:transition-none"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {recent.length > 0 && (
            <ul aria-label="Últimos logros" className="flex gap-1.5">
              {recent.map((item) => (
                <li
                  key={item.code}
                  title={item.name}
                  className="flex size-10 items-center justify-center rounded-full bg-gold-fill/15 text-xl ring-2 ring-gold-fill/60"
                >
                  <span aria-hidden="true">{item.icon}</span>
                  <span className="sr-only">{item.name}</span>
                </li>
              ))}
            </ul>
          )}
          <ButtonLink to="/achievements" variant="secondary" className="ml-auto">
            Ver logros
          </ButtonLink>
        </div>
      </section>
    </Card>
  );
}
