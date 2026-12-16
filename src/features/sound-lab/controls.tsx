import { useId, useState, type ReactNode } from 'react';

const labelClasses = 'text-xs font-extrabold tracking-wide text-muted uppercase';
const fieldClasses =
  'min-h-11 w-full rounded-2xl border-2 border-border bg-background px-3 font-semibold text-foreground focus:border-primary focus:outline-none';

type SliderFieldProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** Texto del valor (p. ej. "0.12 s"); por defecto, el número. */
  format?: (value: number) => string;
  hint?: string;
  onChange: (value: number) => void;
  /** Al soltar el control (ratón, dedo o tecla): aquí suena el resultado. */
  onCommit: (value: number) => void;
};

const SLIDER_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
]);

/** Deslizador con etiqueta y valor visible; suena al soltarlo. */
export function SliderField({
  label,
  value,
  min,
  max,
  step,
  format = String,
  hint,
  onChange,
  onCommit,
}: SliderFieldProps) {
  const id = useId();
  const hintId = useId();
  const text = format(value);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className={labelClasses}>
          {label}
        </label>
        <span className="text-sm font-semibold text-muted tabular-nums" aria-hidden="true">
          {text}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={text}
        aria-describedby={hint ? hintId : undefined}
        onChange={(event) => onChange(Number(event.target.value))}
        onPointerUp={(event) => onCommit(Number(event.currentTarget.value))}
        onKeyUp={(event) => {
          // Solo las teclas que mueven el deslizador (no Tab al llegar a él).
          if (SLIDER_KEYS.has(event.key)) onCommit(Number(event.currentTarget.value));
        }}
        className="w-full accent-primary"
      />
      {hint && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

type SelectFieldProps<T extends string> = {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
};

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
}: SelectFieldProps<T>) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className={labelClasses}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className={fieldClasses}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

type NumberFieldProps = {
  label: string;
  value: number | undefined;
  step: number;
  min?: number;
  max?: number;
  /** Vacío permitido (`undefined`), p. ej. "sin deslizamiento". */
  optional?: boolean;
  placeholder?: string;
  /** Texto bajo el campo (p. ej. el nombre de la nota). */
  extra?: ReactNode;
  onChange: (value: number | undefined) => void;
  /** Al salir del campo o pulsar Enter, si cambió. */
  onCommit: () => void;
};

/** Campo numérico de la tabla de notas; suena al salir del campo (o Enter) si cambió. */
export function NumberField({
  label,
  value,
  step,
  min,
  max,
  optional = false,
  placeholder,
  extra,
  onChange,
  onCommit,
}: NumberFieldProps) {
  const id = useId();
  // Texto en edición: deja escribir "0." o "-" sin que el número lo borre.
  const [text, setText] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const commit = () => {
    setText(null);
    if (dirty) {
      setDirty(false);
      onCommit();
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className={labelClasses}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        step={step}
        min={min}
        max={max}
        placeholder={placeholder}
        value={text ?? (value === undefined ? '' : String(value))}
        onChange={(event) => {
          const raw = event.target.value;
          setText(raw);
          if (raw.trim() === '') {
            if (optional) {
              setDirty(true);
              onChange(undefined);
            }
            return;
          }
          const parsed = Number(raw);
          if (Number.isFinite(parsed)) {
            setDirty(true);
            onChange(parsed);
          }
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit();
        }}
        className={`${fieldClasses} tabular-nums`}
      />
      {extra && <span className="text-xs font-semibold text-muted">{extra}</span>}
    </div>
  );
}

/** Subsección del editor con título. */
export function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-3">
      <h3 id={id} className="text-lg font-extrabold">
        {title}
      </h3>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </div>
  );
}
