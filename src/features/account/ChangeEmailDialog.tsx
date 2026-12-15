import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { AccountField, DialogActions, FormAlert } from './AccountField';
import { accountFormErrors, isEmail } from './account-errors';
import { useChangeEmail } from './account-queries';

type Field = 'email' | 'currentPassword';
const FIELDS: readonly Field[] = ['email', 'currentPassword'];

type ChangeEmailDialogProps = {
  open: boolean;
  currentEmail: string;
  onClose: () => void;
  onChanged: (email: string) => void;
};

/** "Cambiar correo": correo nuevo y contraseña actual (`PATCH /me/email`). */
export function ChangeEmailDialog({
  open,
  currentEmail,
  onClose,
  onChanged,
}: ChangeEmailDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title="Cambiar correo">
      <ChangeEmailForm currentEmail={currentEmail} onCancel={onClose} onChanged={onChanged} />
    </Dialog>
  );
}

function ChangeEmailForm({
  currentEmail,
  onCancel,
  onChanged,
}: Omit<ChangeEmailDialogProps, 'open' | 'onClose'> & { onCancel: () => void }) {
  const id = useId();
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const change = useChangeEmail();
  const fieldId = (field: Field) => `${id}-${field}`;

  const focusFirst = (fieldErrors: Partial<Record<Field, string>>) => {
    const first = FIELDS.find((field) => fieldErrors[field]);
    if (first) document.getElementById(fieldId(first))?.focus();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (change.isPending) return;
    setFormError(null);
    const clientErrors: Partial<Record<Field, string>> = {};
    const trimmed = email.trim();
    if (!isEmail(trimmed)) clientErrors.email = 'Escribe un correo válido.';
    else if (trimmed.toLowerCase() === currentEmail.toLowerCase())
      clientErrors.email = 'Ese ya es tu correo.';
    if (!currentPassword) clientErrors.currentPassword = 'Escribe tu contraseña actual.';
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      focusFirst(clientErrors);
      return;
    }
    change.mutate(
      { email: trimmed, currentPassword },
      {
        onSuccess: (me) => onChanged(me?.email ?? trimmed.toLowerCase()),
        onError: (failure) => {
          const result = accountFormErrors<Field>(failure, {
            passwordField: 'currentPassword',
            emailField: 'email',
            known: FIELDS,
          });
          setErrors(result.fieldErrors);
          setFormError(result.formError);
          focusFirst(result.fieldErrors);
        },
      },
    );
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4" aria-busy={change.isPending}>
      <p className="text-muted">
        Correo actual: <strong className="break-all text-foreground">{currentEmail}</strong>
      </p>
      <AccountField
        id={fieldId('email')}
        label="Correo nuevo"
        type="email"
        autoComplete="email"
        inputMode="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={errors.email}
      />
      <AccountField
        id={fieldId('currentPassword')}
        label="Contraseña actual"
        type="password"
        autoComplete="current-password"
        value={currentPassword}
        onChange={(event) => setCurrentPassword(event.target.value)}
        error={errors.currentPassword}
      />
      {formError && <FormAlert>{formError}</FormAlert>}
      <DialogActions>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={change.isPending}>
          {change.isPending ? 'Guardando…' : 'Cambiar correo'}
        </Button>
      </DialogActions>
    </form>
  );
}
