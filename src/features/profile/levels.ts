import type { ChoosableLevel } from './api';

/** `id` de la bienvenida, destino del enlace "Elegir nivel" de la tarjeta "Hoy". */
export const LEVEL_WELCOME_ID = 'elige-tu-nivel';

type LevelInfo = { level: ChoosableLevel; name: string; description: string; emoji: string };

/** Niveles que se pueden elegir, en orden, con su nombre y descripción (plan del ajuste de nivel, N4). */
export const CHOOSABLE_LEVELS: readonly LevelInfo[] = [
  {
    level: 'A1',
    name: 'Principiante',
    description: 'Estoy empezando: conozco pocas palabras.',
    emoji: '🌱',
  },
  {
    level: 'A2',
    name: 'Básico',
    description: 'Entiendo frases sencillas del día a día.',
    emoji: '🌿',
  },
  {
    level: 'B1',
    name: 'Intermedio',
    description: 'Me defiendo en situaciones cotidianas y en el trabajo.',
    emoji: '🌳',
  },
  {
    level: 'B2',
    name: 'Intermedio alto',
    description: 'Converso con fluidez y quiero pulir vocabulario.',
    emoji: '🚀',
  },
];

export function isChoosableLevel(level: string): level is ChoosableLevel {
  return CHOOSABLE_LEVELS.some((info) => info.level === level);
}
