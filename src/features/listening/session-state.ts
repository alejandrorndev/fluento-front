import type { ListeningItemDto, ListeningSessionDto } from './api';

/** Ítem que toca responder: el primero sin corrección; `null` si ya se respondieron todos. */
export function currentItem(session: ListeningSessionDto): ListeningItemDto | null {
  return session.items.find((item) => !item.answer) ?? null;
}

export function answeredCount(session: ListeningSessionDto): number {
  return session.items.filter((item) => item.answer).length;
}

/**
 * Fallos de la sesión; sale de las correcciones guardadas, así que al retomarla cuenta las ya hechas.
 * Un "No lo entendí" (`skipped`) no es un fallo.
 */
export function mistakesCount(session: ListeningSessionDto): number {
  return session.items.filter((item) => item.answer && !item.answer.correct && !item.answer.skipped)
    .length;
}

/** Puntos de los aciertos hasta ahora (se suman al total al completar la sesión). */
export function pointsSoFar(session: ListeningSessionDto): number {
  return session.items.reduce((sum, item) => sum + (item.answer?.pointsAwarded ?? 0), 0);
}

/** Si el ítem es el último que quedaba por responder. */
export function isLastPending(session: ListeningSessionDto, itemId: string): boolean {
  return session.items.every((item) => item.itemId === itemId || item.answer);
}

/** "1 punto", "8 puntos". */
export function pointsLabel(points: number): string {
  return `${points} ${points === 1 ? 'punto' : 'puntos'}`;
}
