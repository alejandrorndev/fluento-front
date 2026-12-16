import {
  MAX_ATTEMPTS,
  type PronunciationAttemptResultDto,
  type PronunciationItemDto,
  type PronunciationQuality,
  type PronunciationSessionDto,
} from './api';

/** Intentos ya usados en un ítem (el back solo envía los que quedan; un salto los deja en 0). */
export const attemptsUsed = (item: PronunciationItemDto) =>
  item.skipped ? (item.bestQuality ? 1 : 0) : MAX_ATTEMPTS - item.attemptsLeft;

/** Un ítem ya se trabajó si tiene algún intento o se saltó. */
export const isItemTouched = (item: PronunciationItemDto) =>
  item.skipped || item.attemptsLeft < MAX_ATTEMPTS;

/**
 * Ítem por el que se retoma la sesión: el primero sin intentos ni salto. Con todos trabajados
 * devuelve `items.length` (solo falta ver el resumen).
 */
export function resumeIndex(session: PronunciationSessionDto): number {
  const index = session.items.findIndex((item) => !isItemTouched(item));
  return index === -1 ? session.items.length : index;
}

function updateItem(
  session: PronunciationSessionDto,
  itemId: string,
  update: (item: PronunciationItemDto) => PronunciationItemDto,
): PronunciationSessionDto {
  return {
    ...session,
    items: session.items.map((item) => (item.itemId === itemId ? update(item) : item)),
  };
}

/** La sesión en caché tras un intento: lo cuenta y, si es el mejor, guarda sus palabras. */
export function applyAttempt(
  session: PronunciationSessionDto,
  result: PronunciationAttemptResultDto,
): PronunciationSessionDto {
  return updateItem(session, result.itemId, (item) => {
    const isBest = item.bestScore === null || result.score > item.bestScore;
    return {
      ...item,
      attemptsLeft: result.attemptsLeft,
      bestScore: result.bestScore,
      bestQuality: result.bestQuality,
      bestWords: isBest ? result.words : item.bestWords,
    };
  });
}

/** La sesión en caché tras saltar un ítem. */
export function applySkip(
  session: PronunciationSessionDto,
  skipped: PronunciationItemDto,
): PronunciationSessionDto {
  return updateItem(session, skipped.itemId, () => skipped);
}

/** Puntos de un ítem según su mejor calidad (`excellent` 5, `good` 2), antes del tope diario. */
export function itemPoints(item: PronunciationItemDto): number {
  if (item.bestQuality === 'excellent') return 5;
  if (item.bestQuality === 'good') return 2;
  return 0;
}

/**
 * Calidad que cuenta como acierto para los sonidos: `excellent` (90 % o más de las palabras) y
 * `good` (60 % o más), las que dan puntos. `retry` (menos del 60 %) es "Inténtalo otra vez".
 */
export const isGoodQuality = (quality: PronunciationQuality | null) =>
  quality === 'excellent' || quality === 'good';

/** Sesión sin errores: todos los ítems terminaron en 🟢 o 🟡 (ninguno en 🔴, saltado sin intento ni vacío). */
export const isPerfectSession = (items: PronunciationItemDto[]) =>
  items.length > 0 && items.every((item) => isGoodQuality(item.bestQuality));
