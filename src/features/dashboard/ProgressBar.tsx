type ProgressBarProps = {
  /** Nombre accesible de la barra. */
  label: string;
  value: number;
  max: number;
  min?: number;
  /** Texto para lectores de pantalla, p. ej. "5 de 20". */
  valueText?: string;
  /** Pista (fondo) y relleno, con los tokens de la app (p. ej. `bg-primary/15` y `bg-primary`). */
  trackClass?: string;
  fillClass?: string;
  className?: string;
};

/** Barra gruesa y redondeada del Inicio, con `role="progressbar"`. Siempre asoma un poco. */
export function ProgressBar({
  label,
  value,
  max,
  min = 0,
  valueText,
  trackClass = 'bg-primary/15',
  fillClass = 'bg-primary',
  className = 'h-3',
}: ProgressBarProps) {
  const span = max - min;
  const clamped = Math.min(Math.max(value, min), max);
  const percent = span > 0 ? Math.round(((clamped - min) / span) * 100) : 100;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={clamped}
      aria-valuetext={valueText}
      className={`overflow-hidden rounded-full ${trackClass} ${className}`}
    >
      <div
        className={`h-full min-w-2 rounded-full transition-[width] duration-700 motion-reduce:transition-none ${fillClass}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
