const MAX_STARS = 3;

type StarsProps = {
  /** 0–3. */
  count: number;
  /** Tamaño de cada estrella (clases de Tailwind). */
  size?: string;
  /** Aparecen una tras otra (solo si el sistema permite animaciones). */
  animated?: boolean;
  /** Nombre accesible; por defecto "n de 3 estrellas". */
  label?: string;
};

/** Estrellas en SVG: el emoji ⭐ cambia de aspecto según el sistema y no deja pintar las vacías. */
export function Stars({ count, size = 'size-5', animated = false, label }: StarsProps) {
  return (
    <span
      role="img"
      aria-label={label ?? `${count} de ${MAX_STARS} estrellas`}
      className="inline-flex shrink-0 items-center gap-0.5"
    >
      {Array.from({ length: MAX_STARS }, (_, index) => {
        const filled = index < count;
        return (
          <svg
            key={index}
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
            className={`${size} ${filled ? 'text-gold-fill drop-shadow-[0_2px_0_rgb(0_0_0/0.18)]' : 'text-border'} ${
              animated && filled ? 'motion-safe:animate-level-up' : ''
            }`}
            style={animated && filled ? { animationDelay: `${150 + index * 250}ms` } : undefined}
          >
            <path
              fill="currentColor"
              stroke={filled ? 'var(--gold)' : 'none'}
              strokeWidth={1}
              strokeLinejoin="round"
              d="M12 2.8l2.75 5.82 6.37.79-4.7 4.38 1.2 6.31L12 17.03 6.38 20.1l1.2-6.31-4.7-4.38 6.37-.79Z"
            />
          </svg>
        );
      })}
    </span>
  );
}
