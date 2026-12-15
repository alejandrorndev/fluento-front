import { HttpResponse } from 'msw';
import type {
  AchievementDto,
  AchievementItemDto,
  AchievementsDto,
} from '@/features/achievements/api';

/* Imitación de `/achievements` (spec de la fase 2, corte 9). Solo para las pruebas. */

/** Catálogo de los 20 logros, en el orden del back (`achievements.catalog.ts`). */
export const achievementCatalog: AchievementDto[] = [
  ['first-session', 'Primer paso', 'Completa tu primera sesión de estudio.', '👣'],
  ['words-10', 'Coleccionista I', 'Empieza 10 palabras.', '📚'],
  ['words-50', 'Coleccionista II', 'Empieza 50 palabras.', '📚'],
  ['words-100', 'Coleccionista III', 'Empieza 100 palabras.', '📚'],
  ['words-250', 'Coleccionista IV', 'Empieza 250 palabras.', '📚'],
  ['mastered-10', 'Maestro I', 'Lleva 10 palabras a la caja 5.', '🏆'],
  ['mastered-50', 'Maestro II', 'Lleva 50 palabras a la caja 5.', '🏆'],
  ['streak-3', 'En racha I', 'Alcanza una racha de 3 días.', '🔥'],
  ['streak-7', 'En racha II', 'Alcanza una racha de 7 días.', '🔥'],
  ['streak-30', 'En racha III', 'Alcanza una racha de 30 días.', '🔥'],
  ['level-5', 'Subiendo I', 'Llega al nivel de juego 5.', '⭐'],
  ['level-10', 'Subiendo II', 'Llega al nivel de juego 10.', '⭐'],
  [
    'perfect-session',
    'Sin errores',
    'Completa una sesión de estudio sin fallar ningún ejercicio en el primer intento.',
    '💯',
  ],
  ['survival-10', 'Superviviente I', 'Logra 10 aciertos en una partida de Supervivencia.', '❤️'],
  ['survival-25', 'Superviviente II', 'Logra 25 aciertos en una partida de Supervivencia.', '❤️'],
  ['own-words-5', 'Mi diccionario', 'Agrega 5 palabras propias.', '✍️'],
  ['grammar-first', 'Gramático I', 'Aprueba tu primera lección de gramática.', '📖'],
  ['grammar-a1', 'Gramático II', 'Aprueba todas las lecciones de gramática A1.', '📖'],
  ['grammar-all', 'Gramático III', 'Aprueba todas las lecciones de gramática.', '📖'],
  ['topic-complete', 'Tema completo', 'Empieza todas las palabras de un tema.', '🗂️'],
].map(([code, name, description, icon]) => ({
  code: code as AchievementDto['code'],
  name,
  description,
  icon,
}));

/** Un logro del catálogo por su código (p. ej. `achievement('first-session')`). */
export function achievement(code: string): AchievementDto {
  const found = achievementCatalog.find((item) => item.code === code);
  if (!found) throw new Error(`Logro desconocido en las pruebas: ${code}`);
  return found;
}

type ItemState = Partial<Pick<AchievementItemDto, 'unlockedAt' | 'progress'>>;

/**
 * Estado por defecto: 7 desbloqueados (el último, `streak-3`, el 15 de diciembre), Coleccionista II
 * en 34 de 50 y el resto bloqueados, con o sin avance.
 */
export const defaultAchievementStates: Record<string, ItemState> = {
  'first-session': { unlockedAt: '2026-12-01T15:00:00.000Z' },
  'words-10': { unlockedAt: '2026-12-02T15:00:00.000Z' },
  'words-50': { progress: { current: 34, target: 50 } },
  'words-100': { progress: { current: 34, target: 100 } },
  'words-250': { progress: { current: 34, target: 250 } },
  'mastered-10': { unlockedAt: '2026-12-10T15:00:00.000Z' },
  'mastered-50': { progress: { current: 12, target: 50 } },
  'streak-3': { unlockedAt: '2026-12-15T15:00:00.000Z' },
  'streak-7': { progress: { current: 4, target: 7 } },
  'streak-30': { progress: { current: 4, target: 30 } },
  'level-5': { progress: { current: 3, target: 5 } },
  'level-10': { progress: { current: 3, target: 10 } },
  'perfect-session': { unlockedAt: '2026-12-05T15:00:00.000Z' },
  'survival-10': { unlockedAt: '2026-12-08T15:00:00.000Z' },
  'survival-25': { progress: { current: 14, target: 25 } },
  'own-words-5': { progress: { current: 0, target: 5 } },
  'grammar-first': { unlockedAt: '2026-12-12T15:00:00.000Z' },
  'grammar-a1': { progress: { current: 1, target: 6 } },
  'grammar-all': { progress: { current: 1, target: 12 } },
  'topic-complete': { progress: { current: 40, target: 45 } },
};

/** Respuesta de `GET /achievements` con los estados dados (por defecto, 7 de 20). */
export function toAchievements(
  states: Record<string, ItemState> = defaultAchievementStates,
): AchievementsDto {
  const items = achievementCatalog.map((item) => ({
    ...item,
    unlockedAt: states[item.code]?.unlockedAt ?? null,
    progress: states[item.code]?.unlockedAt ? null : (states[item.code]?.progress ?? null),
  }));
  return {
    unlocked: items.filter((item) => item.unlockedAt !== null).length,
    total: items.length,
    items,
  };
}

export const fixtureAchievements = toAchievements();

/** Resolver de `GET /achievements` con un estado fijo. */
export const achievementsResolver =
  (data: AchievementsDto = fixtureAchievements) =>
  () =>
    HttpResponse.json(data);
