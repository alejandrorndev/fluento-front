import { useId, useState, type FormEvent } from 'react';
import type { SessionUserDto } from '@/features/auth/api-types';
import { type ApiError, validationDetails } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';
import { LoginErrorCode } from './api-types';
import {
  EMAIL_TAKEN_MESSAGE,
  normalizeEmail,
  validateCreateAccount,
  type CreateAccountErrors,
  type CreateAccountField,
  type CreateAccountValues,
} from './credentials-form';
import { a11yProps, controlClasses } from './form-controls';
import { Field, FormError } from './form-field';
import { useRegister } from './login-queries';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

type CreateAccountFormProps = {
  /** Tras crear la cuenta (el toast del logro y `me` ya están al día). */
  onCreated?: (user: SessionUserDto) => void;
  /** Si se da, aparece un botón "Cancelar". */
  onCancel?: () => void;
};

const FIELDS: readonly CreateAccountField[] = ['email', 'password', 'confirm'];

/** Reparte un error del back entre los campos y el mensaje general. */
function serverErrors(error: ApiError): { fields: CreateAccountErrors; form: string | null } {
  if (error.code === LoginErrorCode.EmailTaken) {
    return { fields: { email: EMAIL_TAKEN_MESSAGE }, form: null };
  }
  if (error.code === LoginErrorCode.AlreadyRegistered) {
    return { fields: {}, form: 'Ya tienes una cuenta: tu progreso ya está guardado.' };
  }
  const details = validationDetails(error);
  if (error.code === LoginErrorCode.Validation && details.length) {
    const fields: CreateAccountErrors = {};
    for (const detail of details) {
      const field = FIELDS.find((known) => known === detail.field);
      if (field) fields[field] = detail.messages.join(' ');
    }
    if (Object.keys(fields).length > 0) return { fields, form: null };
  }
  return { fields: {}, form: error.message };
}

/**
 * Formulario para que un invitado cree su cuenta: correo, contraseña con indicador de fuerza y
 * confirmación. Valida como el back antes de enviar; el progreso se conserva (mismo usuario).
 */
export function CreateAccountForm({ onCreated, onCancel }: CreateAccountFormProps) {
  const id = useId();
  const register = useRegister();
  const [values, setValues] = useState<CreateAccountValues>({
    email: '',
    password: '',
    confirm: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [server, setServer] = useState<{ fields: CreateAccountErrors; form: string | null }>({
    fields: {},
    form: null,
  });

  const fieldId = (field: CreateAccountField) => `${id}-${field}`;
  const clientErrors = submitted ? validateCreateAccount(values) : {};
  const errors: CreateAccountErrors = { ...server.fields, ...clientErrors };

  const change = (field: CreateAccountField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setServer((current) => ({ fields: { ...current.fields, [field]: undefined }, form: null }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (register.isPending) return;
    setSubmitted(true);
    setServer({ fields: {}, form: null });
    const found = validateCreateAccount(values);
    const first = FIELDS.find((field) => found[field]);
    if (first) {
      document.getElementById(fieldId(first))?.focus();
      return;
    }
    register.mutate(
      { email: normalizeEmail(values.email), password: values.password },
      {
        onSuccess: ({ user }) => onCreated?.(user),
        onError: (error) => {
          const next = serverErrors(error);
          setServer(next);
          const firstServer = FIELDS.find((field) => next.fields[field]);
          if (firstServer) document.getElementById(fieldId(firstServer))?.focus();
        },
      },
    );
  };

  const strengthId = `${fieldId('password')}-strength`;

  return (
    <form
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4"
      aria-busy={register.isPending}
    >
      <Field id={fieldId('email')} label="Correo" error={errors.email}>
        <input
          {...a11yProps(fieldId('email'), errors.email)}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          value={values.email}
          onChange={(event) => change('email', event.target.value)}
          placeholder="nombre@ejemplo.com"
          className={controlClasses}
        />
      </Field>
      <Field
        id={fieldId('password')}
        label="Contraseña"
        error={errors.password}
        after={<PasswordStrengthMeter id={strengthId} password={values.password} />}
      >
        <input
          {...a11yProps(fieldId('password'), errors.password, strengthId)}
          type="password"
          name="new-password"
          autoComplete="new-password"
          value={values.password}
          onChange={(event) => change('password', event.target.value)}
          className={controlClasses}
        />
      </Field>
      <Field id={fieldId('confirm')} label="Repite la contraseña" error={errors.confirm}>
        <input
          {...a11yProps(fieldId('confirm'), errors.confirm)}
          type="password"
          name="confirm-password"
          autoComplete="new-password"
          value={values.confirm}
          onChange={(event) => change('confirm', event.target.value)}
          className={controlClasses}
        />
      </Field>

      {server.form && <FormError>{server.form}</FormError>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button type="submit" disabled={register.isPending}>
          {register.isPending ? 'Creando tu cuenta…' : 'Crear cuenta'}
        </Button>
      </div>
    </form>
  );
}
