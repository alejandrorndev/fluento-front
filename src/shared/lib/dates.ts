/*
 * Fechas de calendario de la API (`YYYY-MM-DD`, ya en la zona del usuario).
 * Se leen como fecha local: `new Date('2026-12-12')` sería medianoche UTC y podría caer el día anterior.
 */

const weekdayFormat = new Intl.DateTimeFormat('es', { weekday: 'long' });
const dayMonthFormat = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' });

/** `2026-12-12` → fecha local a medianoche. */
export function parseCalendarDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** Fecha local de hoy como `YYYY-MM-DD`. */
export function todayCalendarDate(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * "sábado 12 de diciembre"; con el año si no es el actual ("sábado 9 de enero de 2027").
 * `Intl` pone una coma tras el día de la semana, así que se arma por partes.
 */
export function formatCalendarDate(value: string, now: Date = new Date()): string {
  const date = parseCalendarDate(value);
  const text = `${weekdayFormat.format(date)} ${dayMonthFormat.format(date)}`;
  return date.getFullYear() === now.getFullYear() ? text : `${text} de ${date.getFullYear()}`;
}
