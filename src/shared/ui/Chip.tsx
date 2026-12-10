import type { ReactNode } from 'react';

type ChipProps = {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  /** Contador en una píldora junto al texto. */
  count?: ReactNode;
};

/** Botón de filtro o selección con `aria-pressed`. */
export function Chip({ active, onClick, children, count }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border-2 px-4 py-1.5 text-sm font-bold whitespace-nowrap transition active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        active
          ? 'border-primary bg-primary text-on-primary shadow-[0_3px_0_0_rgb(0_0_0/0.2)]'
          : 'border-border bg-surface text-foreground hover:border-primary'
      }`}
    >
      {children}
      {count !== undefined && (
        <>
          {' '}
          <span
            className={`rounded-full px-2 text-xs font-extrabold ${
              active ? 'bg-on-primary/20' : 'bg-primary/10 text-primary'
            }`}
          >
            {count}
          </span>
        </>
      )}
    </button>
  );
}

/** Fila de chips: se desplaza en horizontal en pantallas pequeñas y se reparte en varias líneas desde `sm`. */
export function ChipRow({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-0.5 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      {children}
    </div>
  );
}

export function ChipGroupLabel({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="text-xs font-extrabold tracking-wide text-muted uppercase">
      {children}
    </p>
  );
}
