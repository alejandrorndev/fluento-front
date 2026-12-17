import { CHOOSABLE_LEVELS } from '@/features/profile/levels';

/** Nivel de inglés siguiente al dado (A1 → A2 … B2 → `null`: no hay más). */
export function nextCefrLevel(level: string | undefined): string | null {
  const index = CHOOSABLE_LEVELS.findIndex((info) => info.level === level);
  if (index === -1) return null;
  return CHOOSABLE_LEVELS[index + 1]?.level ?? null;
}
