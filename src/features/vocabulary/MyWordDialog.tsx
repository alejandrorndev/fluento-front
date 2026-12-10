import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import type { WordDto } from './api';
import { partOfSpeechLabels } from './labels';
import {
  emptyMyWordValues,
  errorsFromApi,
  hasErrors,
  MEANING_MAX,
  MY_WORD_FIELDS,
  MY_WORD_LEVELS,
  TERM_MAX,
  toCreateBody,
  toUpdateBody,
  validateMyWord,
  valuesFromWord,
  type MyWordField,
  type MyWordFieldErrors,
  type MyWordFormValues,
} from './my-word-form';
import { useCreateMyWord, useUpdateMyWord } from './queries';

type MyWordDialogProps = {
  open: boolean;
  /** La palabra a editar; sin ella, el diálogo agrega una nueva. */
  word?: WordDto | null;
  onClose: () => void;
  /** Tras guardar: la palabra como quedó y si era nueva. */
  onSaved: (word: WordDto, created: boolean) => void;
};

/** Diálogo "Agregar palabra" / "Editar palabra" con el formulario de una palabra propia. */
export function MyWordDialog({ open, word, onClose, onSaved }: MyWordDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title={word ? 'Editar palabra' : 'Agregar palabra'}>
      {/* `key`: cada apertura empieza con el formulario limpio. */}
      <MyWordForm
        key={word?.id ?? 'new'}
        word={word ?? null}
        onCancel={onClose}
        onSaved={onSaved}
      />
    </Dialog>
  );
}

const PARTS_OF_SPEECH = Object.keys(partOfSpeechLabels) as (keyof typeof partOfSpeechLabels)[];

const controlClasses =
  'min-h-12 w-full rounded-2xl border-2 border-border bg-background px-4 py-2 text-base font-semibold text-foreground placeholder:text-muted placeholder:font-normal focus:border-primary focus:outline-none aria-invalid:border-error motion-safe:transition';

type MyWordFormProps = {
  word: WordDto | null;
  onCancel: () => void;
  onSaved: (word: WordDto, created: boolean) => void;
};

function MyWordForm({ word, onCancel, onSaved }: MyWordFormProps) {
  const formId = useId();
  const [initial] = useState<MyWordFormValues>(() =>
    word ? valuesFromWord(word) : emptyMyWordValues,
  );
  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<MyWordFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const create = useCreateMyWord();
  const update = useUpdateMyWord();
  const saving = create.isPending || update.isPending;

  // Tras el primer intento, la validación del navegador sigue a cada cambio.
  const errors: MyWordFieldErrors = {
    ...serverErrors,
    ...(submitted ? validateMyWord(values) : {}),
  };

  const fieldId = (field: MyWordField) => `${formId}-${field}`;
  const focusFirstError = (fieldErrors: MyWordFieldErrors) => {
    const first = MY_WORD_FIELDS.find((field) => fieldErrors[field]);
    if (first) document.getElementById(fieldId(first))?.focus();
  };

  const change = (field: MyWordField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    // El error del back de ese campo ya no aplica al valor nuevo.
    setServerErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const showApiError = (error: Parameters<typeof errorsFromApi>[0]) => {
    const { fieldErrors, formError: message } = errorsFromApi(error);
    setServerErrors(fieldErrors);
    setFormError(message);
    focusFirstError(fieldErrors);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    setFormError(null);
    const clientErrors = validateMyWord(values);
    if (hasErrors(clientErrors)) {
      setServerErrors({});
      focusFirstError(clientErrors);
      return;
    }

    if (!word) {
      create.mutate(toCreateBody(values), {
        onSuccess: (saved) => onSaved(saved, true),
        onError: showApiError,
      });
      return;
    }
    const body = toUpdateBody(initial, values);
    if (Object.keys(body).length === 0) {
      onCancel();
      return;
    }
    update.mutate(
      { id: word.id, body },
      { onSuccess: (saved) => onSaved(saved, false), onError: showApiError },
    );
  };

  /** Atributos de accesibilidad y valor de un campo. */
  const control = (field: MyWordField, hint?: boolean) => {
    const describedBy = [
      hint ? `${fieldId(field)}-hint` : null,
      errors[field] ? `${fieldId(field)}-error` : null,
    ].filter(Boolean);
    return {
      id: fieldId(field),
      name: field,
      value: values[field],
      'aria-invalid': errors[field] ? true : undefined,
      'aria-describedby': describedBy.length > 0 ? describedBy.join(' ') : undefined,
    };
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4" aria-busy={saving}>
      <Field
        id={fieldId('term')}
        label="Palabra en inglés"
        hint={`Hasta ${TERM_MAX} caracteres.`}
        error={errors.term}
      >
        <input
          {...control('term', true)}
          onChange={(event) => change('term', event.target.value)}
          lang="en"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="p. ej. deadline"
          className={controlClasses}
        />
      </Field>

      <Field
        id={fieldId('meaningEs')}
        label="Significado en español"
        hint={`Hasta ${MEANING_MAX} caracteres.`}
        error={errors.meaningEs}
      >
        <input
          {...control('meaningEs', true)}
          onChange={(event) => change('meaningEs', event.target.value)}
          autoComplete="off"
          placeholder="p. ej. fecha límite"
          className={controlClasses}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={fieldId('partOfSpeech')} label="Tipo de palabra" error={errors.partOfSpeech}>
          <select
            {...control('partOfSpeech')}
            onChange={(event) => change('partOfSpeech', event.target.value)}
            className={controlClasses}
          >
            <option value="" disabled>
              Elige un tipo
            </option>
            {PARTS_OF_SPEECH.map((pos) => (
              <option key={pos} value={pos}>
                {partOfSpeechLabels[pos]}
              </option>
            ))}
          </select>
        </Field>

        <Field id={fieldId('cefrLevel')} label="Nivel" optional error={errors.cefrLevel}>
          <select
            {...control('cefrLevel')}
            onChange={(event) => change('cefrLevel', event.target.value)}
            className={controlClasses}
          >
            {!word && <option value="">Mi nivel actual</option>}
            {MY_WORD_LEVELS.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field
        id={fieldId('exampleEn')}
        label="Frase de ejemplo en inglés"
        optional
        hint="Debe incluir la palabra. Sin frase, practicarás escribiendo la palabra a partir de su significado."
        error={errors.exampleEn}
      >
        <textarea
          {...control('exampleEn', true)}
          onChange={(event) => change('exampleEn', event.target.value)}
          lang="en"
          rows={2}
          placeholder="p. ej. The deadline is on Friday."
          className={`${controlClasses} resize-y`}
        />
      </Field>

      <Field
        id={fieldId('exampleEs')}
        label="Traducción del ejemplo"
        optional
        error={errors.exampleEs}
      >
        <textarea
          {...control('exampleEs')}
          onChange={(event) => change('exampleEs', event.target.value)}
          rows={2}
          placeholder="p. ej. La fecha límite es el viernes."
          className={`${controlClasses} resize-y`}
        />
      </Field>

      {formError && (
        <p
          role="alert"
          className="rounded-2xl border-2 border-error/50 bg-error/10 p-3 font-semibold text-error"
        >
          {formError}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? 'Guardando…' : word ? 'Guardar cambios' : 'Agregar palabra'}
        </Button>
      </div>
    </form>
  );
}

type FieldProps = {
  id: string;
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
};

/** Etiqueta, control, pista y error de un campo. Los ids de pista y error siguen al del control. */
function Field({ id, label, optional = false, hint, error, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-bold text-foreground">
        {label}
        {optional && <span className="font-semibold text-muted"> (opcional)</span>}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-bold text-error">
          <span aria-hidden="true">⚠️ </span>
          {error}
        </p>
      )}
    </div>
  );
}
