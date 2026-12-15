import type { CefrLevel } from '@/features/vocabulary/api';
import type { DialogueCategory, DialogueQuality } from './api';

/** Nombre de cada nivel en la lista de diálogos. */
export const dialogueLevelNames: Partial<Record<CefrLevel, string>> = {
  A1: 'Básico',
  A2: 'Elemental',
  B1: 'Intermedio',
  B2: 'Intermedio alto',
};

export const categoryLabels: Record<DialogueCategory, string> = {
  work: 'Trabajo',
  daily: 'Vida diaria',
};

export const categoryIcons: Record<DialogueCategory, string> = {
  work: '💼',
  daily: '☕',
};

/** Veredicto de cada respuesta: icono, título y colores. */
export const qualityInfo: Record<
  DialogueQuality,
  { icon: string; title: string; short: string; box: string; text: string }
> = {
  best: {
    icon: '✅',
    title: '¡La mejor respuesta!',
    short: 'Mejor',
    box: 'border-success/60 bg-success/10',
    text: 'text-success-strong',
  },
  ok: {
    icon: '👍',
    title: 'Aceptable',
    short: 'Aceptable',
    box: 'border-gold-fill/70 bg-gold-fill/10',
    text: 'text-gold',
  },
  wrong: {
    icon: '❌',
    title: 'No adecuada',
    short: 'No adecuada',
    box: 'border-error/50 bg-error/10',
    text: 'text-error',
  },
};

/** "1 punto", "5 puntos". */
export const pointsLabel = (points: number) => `${points} ${points === 1 ? 'punto' : 'puntos'}`;

/**
 * Puntos de una respuesta durante la partida. Ya están sumados a tu total (corte 5.1), así que se
 * dicen ganados: "+5 puntos ganados", "+1 punto ganado"; sin puntos, "Sin puntos".
 */
export const earnedLabel = (points: number) =>
  points > 0 ? `+${pointsLabel(points)} ${points === 1 ? 'ganado' : 'ganados'}` : 'Sin puntos';
