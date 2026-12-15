import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ToastContext, type Toast, type ToastApi, type ToastInput } from './toast-context';

/** Tiempo en pantalla de cada aviso. Se pausa mientras el puntero o el foco están encima. */
export const TOAST_DURATION_MS = 5000;

/**
 * Avisos emergentes de toda la app. La región está siempre en el DOM (así el lector de pantalla
 * anuncia cada aviso nuevo) y cada aviso es un `role="status"`, que no interrumpe.
 *
 * Posición: en el celular, sobre la barra de pestañas y a todo el ancho; desde 640 px, abajo a la
 * derecha con un máximo de 24 rem. Se apilan; el más nuevo queda abajo, cerca de la mirada.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      showToast: (input: ToastInput) => {
        const id = nextId.current++;
        setToasts((current) => [...current, { ...input, id }]);
      },
    }),
    [],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-label="Avisos"
        role="region"
        className="pointer-events-none fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom)+0.75rem)] z-50 flex flex-col items-stretch gap-3 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-96"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(TOAST_DURATION_MS);

  useEffect(() => {
    if (paused) return;
    const startedAt = Date.now();
    const timer = setTimeout(() => onDismiss(toast.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt));
    };
  }, [paused, onDismiss, toast.id]);

  const achievement = toast.tone === 'achievement';

  return (
    <div
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`pointer-events-auto relative flex items-center gap-3 overflow-hidden rounded-3xl border-2 bg-surface py-3 pr-2 pl-4 shadow-lg motion-safe:animate-toast-in ${
        achievement ? 'border-gold-fill' : 'border-border'
      }`}
    >
      {achievement && (
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-brand-warm" />
      )}
      {toast.icon && (
        <span
          aria-hidden="true"
          className={`flex size-12 shrink-0 items-center justify-center rounded-2xl text-3xl ${
            achievement ? 'bg-gold-fill/20' : 'bg-primary/10'
          }`}
        >
          {toast.icon}
        </span>
      )}
      <p className="flex min-w-0 flex-1 flex-col">
        <span className={`text-sm font-extrabold ${achievement ? 'text-gold' : 'text-muted'}`}>
          {achievement && <span aria-hidden="true">🏅 </span>}
          {toast.title}
        </span>
        {toast.message && (
          <>
            {' '}
            <span className="text-lg leading-snug font-extrabold break-words">{toast.message}</span>
          </>
        )}
      </p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Cerrar aviso"
        className="flex size-11 shrink-0 items-center justify-center self-start rounded-full text-xl font-bold text-muted transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}
