import type { ComponentProps, ReactNode } from 'react';

export const controlClasses =
  'min-h-12 w-full min-w-0 rounded-2xl border-2 border-border bg-background px-4 py-2 text-base font-semibold text-foreground placeholder:text-muted placeholder:font-normal focus:border-primary focus:outline-none aria-invalid:border-error motion-safe:transition';

type AccountFieldProps = Omit<ComponentProps<'input'>, 'id'> & {
  id: string;
  label: string;
  hint?: string;
  error?: string;
};

/** Campo de texto con etiqueta, pista y error enlazados por `aria-describedby`. */
export function AccountField({
  id,
  label,
  hint,
  error,
  className = '',
  ...input
}: AccountFieldProps) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-bold text-foreground">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy.length > 0 ? describedBy.join(' ') : undefined}
        className={`${controlClasses} ${className}`}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="text-sm font-bold text-error">
      <span aria-hidden="true">⚠️ </span>
      {children}
    </p>
  );
}

/** Error general de un formulario, anunciado al aparecer. */
export function FormAlert({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-2xl border-2 border-error/50 bg-error/10 p-3 font-semibold text-error"
    >
      {children}
    </p>
  );
}

/** Botones al pie de un diálogo: en el celular, el principal arriba. */
export function DialogActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">{children}</div>;
}
