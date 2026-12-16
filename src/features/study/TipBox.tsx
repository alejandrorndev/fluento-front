import type { ReactNode } from 'react';

type TipBoxProps = {
  children: ReactNode;
  /** Acción junto al texto (p. ej. 🐢 para oírlo lento). */
  action?: ReactNode;
  className?: string;
};

/**
 * "💡 Pista": ayuda cálida y discreta que aparece antes de responder tras varios fallos. Es una
 * nota (`role="note"`) que se anuncia de forma educada al aparecer; entra suave si se permite
 * movimiento.
 */
export function TipBox({ children, action, className = '' }: TipBoxProps) {
  return (
    <div
      role="note"
      aria-label="Pista"
      aria-live="polite"
      className={`flex items-start gap-3 rounded-2xl border-2 border-gold-fill/50 bg-gold-fill/10 px-4 py-3 motion-safe:animate-page-in ${className}`}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-sm font-extrabold tracking-wide text-gold uppercase">
          <span aria-hidden="true">💡 </span>Pista
        </p>
        <div className="flex flex-col gap-1 font-semibold break-words text-foreground">
          {children}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
