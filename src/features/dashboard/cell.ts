/** Aspecto de las celdas del bento del Inicio. Solo tokens de la app: el modo oscuro sale de `.dark`. */
export type CellTone = 'default' | 'hero' | 'bonus';

const toneClasses: Record<CellTone, string> = {
  default: 'border-border bg-surface shadow-sm',
  hero: 'border-primary/35 bg-surface shadow-lg shadow-primary/10',
  bonus: 'border-gold-fill/55 bg-gold-fill/15 shadow-sm',
};

export function cellClasses(tone: CellTone = 'default', className = ''): string {
  return `min-w-0 rounded-3xl border-2 p-4 sm:p-6 ${toneClasses[tone]} ${className}`;
}

/** Foco visible de los enlaces y botones del Inicio. */
export const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
