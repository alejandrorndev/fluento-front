import type { ChoosableLevel, CefrLevel, LevelSource } from './api';

/** `id` de la bienvenida, destino del enlace "Elegir nivel" de la tarjeta "Hoy". */
export const LEVEL_WELCOME_ID = 'elige-tu-nivel';

/** Niveles del MCER en orden, de A1 a C2. */
export const CEFR_ORDER: readonly CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/**
 * Descriptores "Puedo…" del MCER por nivel, adaptados y en español. Única fuente: la usan la
 * bienvenida, Ajustes → Nivel y el examen de nivel (autoevaluación y resultado). El primero de cada
 * nivel es el resumen que se muestra en las tarjetas.
 */
export const CAN_DO: Readonly<Record<CefrLevel, readonly string[]>> = {
  A1: [
    'Puedo presentarme y entender frases muy básicas si me hablan despacio.',
    'Puedo decir mi nombre, de dónde soy y qué me gusta.',
    'Puedo pedir algo sencillo en una tienda o en un café.',
  ],
  A2: [
    'Puedo hablar de mi familia, mi trabajo y mi rutina con frases sencillas.',
    'Puedo entender anuncios y mensajes cortos y claros.',
    'Puedo hacer compras y pedir indicaciones por la calle.',
  ],
  B1: [
    'Puedo desenvolverme en un viaje y en situaciones cotidianas.',
    'Puedo entender las ideas principales de una conversación clara sobre temas conocidos.',
    'Puedo contar experiencias y dar mi opinión de forma sencilla.',
  ],
  B2: [
    'Puedo conversar con fluidez con nativos sobre temas variados.',
    'Puedo entender textos y charlas largas, aunque traten temas que no conozco.',
    'Puedo defender un punto de vista con argumentos.',
  ],
  C1: [
    'Puedo expresarme con fluidez y espontaneidad sin buscar las palabras.',
    'Puedo entender textos largos y exigentes y captar lo que no se dice de forma explícita.',
    'Puedo usar el inglés con soltura en el trabajo y en los estudios.',
  ],
  C2: [
    'Puedo entender prácticamente todo lo que leo u oigo.',
    'Puedo resumir información de distintas fuentes de forma coherente.',
    'Puedo expresar matices finos de significado con precisión.',
  ],
};

/** Nombre corto de cada nivel ("Principiante", "Intermedio"…). */
export const LEVEL_NAMES: Readonly<Record<CefrLevel, string>> = {
  A1: 'Principiante',
  A2: 'Básico',
  B1: 'Intermedio',
  B2: 'Intermedio alto',
  C1: 'Avanzado',
  C2: 'Maestría',
};

type LevelInfo = { level: ChoosableLevel; name: string; description: string; emoji: string };

const LEVEL_EMOJI: Readonly<Record<ChoosableLevel, string>> = {
  A1: '🌱',
  A2: '🌿',
  B1: '🌳',
  B2: '🚀',
};

/** Niveles que se pueden elegir, en orden, con su nombre y su descriptor "Puedo…" principal. */
export const CHOOSABLE_LEVELS: readonly LevelInfo[] = (['A1', 'A2', 'B1', 'B2'] as const).map(
  (level) => ({
    level,
    name: LEVEL_NAMES[level],
    description: CAN_DO[level][0],
    emoji: LEVEL_EMOJI[level],
  }),
);

export function isChoosableLevel(level: string): level is ChoosableLevel {
  return CHOOSABLE_LEVELS.some((info) => info.level === level);
}

/** `true` si `next` es un nivel inferior a `current` (bajar pausa palabras). */
export function isLowerLevel(next: CefrLevel, current: CefrLevel): boolean {
  return CEFR_ORDER.indexOf(next) < CEFR_ORDER.indexOf(current);
}

/**
 * Primer nivel cuyas palabras quedan en pausa con `level`: las empezadas 2 o más niveles por
 * encima (las del nivel siguiente siguen en el repaso). `null` si no hay ninguno por encima.
 */
export function pausedFromLevel(level: CefrLevel): CefrLevel | null {
  return CEFR_ORDER[CEFR_ORDER.indexOf(level) + 2] ?? null;
}

/**
 * Aviso al bajar a `level`: qué palabras quedan en pausa y que no se pierden. Lo comparten el
 * diálogo "Cambia tu nivel" y el resultado del examen.
 */
export function lowerLevelPauseText(level: CefrLevel): string {
  const from = pausedFromLevel(level);
  const which = from
    ? `Las palabras que empezaste de ${from} en adelante`
    : `Las palabras que empezaste de 2 o más niveles por encima de ${level}`;
  return `${which} quedarán en pausa (las del nivel siguiente siguen en tu repaso). No se pierden: vuelven al subir de nivel.`;
}

const MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sept',
  'oct',
  'nov',
  'dic',
];

/** "16 dic" (fecha local), o `null` si no hay fecha válida. */
function shortDate(date: string | null | undefined): string | null {
  if (!date) return null;
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return null;
  return `${parsed.getDate()} ${MONTHS[parsed.getMonth()]}`;
}

/**
 * De dónde salió el nivel, para Ajustes: "Nivel por defecto", "Elegido por ti el 16 dic" o
 * "Según tu examen del 16 dic". Sin origen (`null`) cuenta como por defecto.
 */
export function levelSourceLabel(
  source: LevelSource | null | undefined,
  date: string | null | undefined,
): string {
  const day = shortDate(date);
  switch (source) {
    case 'manual':
      return day ? `Elegido por ti el ${day}` : 'Elegido por ti';
    case 'placement':
      return day ? `Según tu examen del ${day}` : 'Según tu examen';
    default:
      return 'Nivel por defecto';
  }
}
