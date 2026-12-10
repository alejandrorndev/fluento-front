import { useId, useState, type FormEvent } from 'react';
import type { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';
import type { ChoosableLevel } from './api';
import { CHOOSABLE_LEVELS } from './levels';

type LevelPickerProps = {
  /** Nivel marcado al abrir; `null` si aún no se eligió. */
  initial: ChoosableLevel | null;
  onSubmit: (level: ChoosableLevel) => void;
  isPending: boolean;
  error: ApiError | null;
  /** Texto del botón con el nivel marcado, p. ej. `Empezar con A1`. */
  submitLabel: (level: ChoosableLevel) => string;
};

/** Cuatro tarjetas grandes (A1–B2) como botones de opción, y el botón para guardar. */
export function LevelPicker({
  initial,
  onSubmit,
  isPending,
  error,
  submitLabel,
}: LevelPickerProps) {
  const name = useId();
  const [selected, setSelected] = useState<ChoosableLevel | null>(initial);
  const unchanged = selected === null || (initial !== null && selected === initial);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (selected && !unchanged) onSubmit(selected);
  };

  return (
    <form onSubmit={submit} className="@container flex flex-col gap-4">
      <fieldset className="flex min-w-0 flex-col gap-3">
        <legend className="sr-only">Nivel de inglés</legend>
        {/* Una columna en celular, dos en el diálogo y en tablet, cuatro en una tarjeta ancha. */}
        <div className="grid gap-3 @md:grid-cols-2 @4xl:grid-cols-4">
          {CHOOSABLE_LEVELS.map(({ level, name: levelName, description, emoji }) => {
            const checked = selected === level;
            return (
              <label
                key={level}
                className={`group relative flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary motion-safe:active:translate-y-0.5 ${
                  checked
                    ? 'border-primary bg-primary/10 shadow-[0_4px_0_0_var(--primary)]'
                    : 'border-border bg-surface shadow-[0_4px_0_0_var(--border)] hover:border-primary'
                }`}
              >
                <input
                  type="radio"
                  name={name}
                  value={level}
                  checked={checked}
                  onChange={() => setSelected(level)}
                  aria-labelledby={`${name}-${level}-name`}
                  aria-describedby={`${name}-${level}-description`}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`text-3xl ${checked ? 'motion-safe:animate-pop' : ''}`}
                >
                  {emoji}
                </span>
                <span className="flex flex-col gap-1">
                  <span id={`${name}-${level}-name`} className="text-lg font-extrabold">
                    <span className="text-primary">{level}</span> · {levelName}
                  </span>
                  <span
                    id={`${name}-${level}-description`}
                    className="text-sm font-semibold text-muted"
                  >
                    {description}
                  </span>
                </span>
                {checked && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 right-3 text-lg font-extrabold text-primary"
                  >
                    ✓
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>
      <p className="text-sm text-muted">
        Te mostraremos primero palabras de tu nivel. Cuando las domines, pasarás al siguiente.
      </p>
      {error && (
        <p
          role="alert"
          className="rounded-2xl border-2 border-error/50 bg-error/10 p-3 font-semibold text-error"
        >
          {error.message}
        </p>
      )}
      <Button
        type="submit"
        disabled={unchanged || isPending}
        className="w-full text-lg sm:w-auto sm:self-center"
      >
        {isPending ? 'Guardando…' : selected ? submitLabel(selected) : 'Elige tu nivel'}
      </Button>
    </form>
  );
}
