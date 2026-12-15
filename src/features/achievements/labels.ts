import type { AchievementItemDto } from './api';

const dayMonthFormat = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' });

/**
 * Fecha del desbloqueo en la zona del usuario: "15 de diciembre"; con el año si no es el actual
 * ("3 de enero de 2025").
 */
export function formatUnlockedDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const text = dayMonthFormat.format(date);
  return date.getFullYear() === now.getFullYear() ? text : `${text} de ${date.getFullYear()}`;
}

/** Avance mostrable de un logro bloqueado (con algo hecho y sin pasarse del objetivo). */
export function visibleProgress(
  item: AchievementItemDto,
): { current: number; target: number } | null {
  if (item.unlockedAt || !item.progress || item.progress.target <= 0) return null;
  return {
    current: Math.min(item.progress.current, item.progress.target),
    target: item.progress.target,
  };
}

/**
 * Nombre accesible de la tarjeta: "Primer paso, desbloqueado el 15 de diciembre",
 * "Coleccionista II, bloqueado, 34 de 50" o "Sin errores, bloqueado".
 */
export function achievementLabel(item: AchievementItemDto, now: Date = new Date()): string {
  if (item.unlockedAt) {
    return `${item.name}, desbloqueado el ${formatUnlockedDate(item.unlockedAt, now)}`;
  }
  const progress = visibleProgress(item);
  return progress
    ? `${item.name}, bloqueado, ${progress.current} de ${progress.target}`
    : `${item.name}, bloqueado`;
}

/** "1 logro" / "3 logros". */
export const achievementsCount = (count: number) => (count === 1 ? '1 logro' : `${count} logros`);
