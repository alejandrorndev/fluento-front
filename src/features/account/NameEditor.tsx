import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Button } from '@/shared/ui/Button';
import { FieldError, FormAlert, controlClasses } from './AccountField';
import { accountFormErrors } from './account-errors';
import { useUpdateName } from './account-queries';
import { NAME_MAX, NAME_MIN } from './profile-api-types';

/** Nombre del usuario con edición en línea (`PATCH /me`). Escape cancela. */
export function NameEditor({ name }: { name: string }) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const update = useUpdateName();

  const start = () => {
    setValue(name);
    setError(null);
    setFormError(null);
    setSaved(false);
    setEditing(true);
  };

  const stop = () => {
    setEditing(false);
    // El botón "Editar" vuelve a aparecer en el siguiente render.
    requestAnimationFrame(() => editButton.current?.focus());
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (update.isPending) return;
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      setError('Escribe tu nombre.');
      return;
    }
    if (trimmed.length < NAME_MIN) {
      setError(`Usa al menos ${NAME_MIN} caracteres.`);
      return;
    }
    if (trimmed.length > NAME_MAX) {
      setError(`Usa como máximo ${NAME_MAX} caracteres.`);
      return;
    }
    if (trimmed === name) {
      stop();
      return;
    }
    setError(null);
    setFormError(null);
    update.mutate(trimmed, {
      onSuccess: () => {
        setSaved(true);
        stop();
      },
      onError: (failure) => {
        const { fieldErrors, formError: message } = accountFormErrors(failure, {
          known: ['name'],
        });
        setError(fieldErrors.name ?? null);
        setFormError(message);
      },
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      stop();
    }
  };

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-muted">Nombre</p>
          <p className="text-lg font-extrabold break-words">{name}</p>
          {saved && (
            <p role="status" className="text-sm font-semibold text-success-strong">
              Nombre guardado.
            </p>
          )}
        </div>
        <Button ref={editButton} variant="secondary" onClick={start} aria-label="Editar nombre">
          Editar
        </Button>
      </div>
    );
  }

  const inputId = `${id}-name`;
  return (
    <form
      noValidate
      onSubmit={submit}
      onKeyDown={onKeyDown}
      className="flex flex-col gap-2"
      aria-busy={update.isPending}
    >
      <label htmlFor={inputId} className="text-sm font-bold text-muted">
        Nombre
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={inputId}
          autoFocus
          value={value}
          onChange={(event) => setValue(event.target.value)}
          maxLength={NAME_MAX + 10}
          autoComplete="nickname"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={controlClasses}
        />
        <div className="flex gap-2">
          <Button type="submit" disabled={update.isPending} className="flex-1 sm:flex-none">
            {update.isPending ? 'Guardando…' : 'Guardar'}
          </Button>
          <Button variant="secondary" onClick={stop} className="flex-1 sm:flex-none">
            Cancelar
          </Button>
        </div>
      </div>
      {error && <FieldError id={`${inputId}-error`}>{error}</FieldError>}
      {formError && <FormAlert>{formError}</FormAlert>}
    </form>
  );
}
