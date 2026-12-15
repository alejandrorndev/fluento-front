import type { ReactNode } from 'react';

type FieldProps = {
  id: string;
  label: string;
  error?: string;
  /** Contenido bajo el control (p. ej. el indicador de fuerza). */
  after?: ReactNode;
  children: ReactNode;
};

/** Etiqueta, control y error de un campo. El id del error es `<id>-error`. */
export function Field({ id, label, error, after, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-bold text-foreground">
        {label}
      </label>
      {children}
      {after}
      {error && (
        <p id={`${id}-error`} className="text-sm font-bold text-error">
          <span aria-hidden="true">⚠️ </span>
          {error}
        </p>
      )}
    </div>
  );
}

/** Mensaje de error del formulario completo. */
export function FormError({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-2xl border-2 border-error/50 bg-error/10 p-3 font-semibold text-error"
    >
      {children}
    </p>
  );
}
