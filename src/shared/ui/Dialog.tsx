import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  /**
   * `center` (por defecto): tarjeta centrada (abajo en celular).
   * `sheet`: hoja inferior a todo el ancho que sube desde abajo y respeta el área segura.
   */
  variant?: 'center' | 'sheet';
};

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Diálogo modal accesible: `role="dialog"`, `aria-modal`, título como nombre, foco dentro y atrapado,
 * Escape, el botón "Cerrar" o un clic fuera lo cierran, y el foco vuelve a donde estaba.
 * No usa `<dialog>` porque jsdom no implementa `showModal()`.
 */
export function Dialog({ open, onClose, title, children, variant = 'center' }: DialogProps) {
  if (!open) return null;
  return createPortal(
    <DialogPanel onClose={onClose} title={title} variant={variant}>
      {children}
    </DialogPanel>,
    document.body,
  );
}

function DialogPanel({ onClose, title, children, variant }: Omit<DialogProps, 'open'>) {
  const sheet = variant === 'sheet';
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab' || !panelRef.current) return;
    const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panelRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6 ${
        sheet ? '' : 'p-3'
      }`}
    >
      <div
        aria-hidden="true"
        data-testid="dialog-backdrop"
        className="absolute inset-0 bg-[#0b0820]/60 motion-safe:transition-opacity"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={`relative flex w-full max-w-lg flex-col gap-4 overflow-y-auto border-2 border-border bg-surface p-5 shadow-xl outline-none sm:rounded-3xl sm:p-6 ${
          sheet
            ? 'max-h-[calc(100svh-2rem)] rounded-t-3xl border-b-0 pb-[calc(1.25rem+env(safe-area-inset-bottom))] motion-safe:animate-sheet-up max-sm:max-w-none sm:border-b-2'
            : 'max-h-[calc(100svh-1.5rem)] rounded-3xl motion-safe:animate-pop'
        }`}
      >
        {sheet && (
          <span
            aria-hidden="true"
            className="mx-auto -mt-2 -mb-1 h-1.5 w-10 shrink-0 rounded-full bg-border sm:hidden"
          />
        )}
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-2xl font-extrabold text-primary">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-border text-lg font-bold text-muted transition hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
