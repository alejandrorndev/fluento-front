import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { AccountField, DialogActions, FormAlert } from './AccountField';
import { accountFormErrors } from './account-errors';
import { useChangePassword } from './account-queries';
import { PASSWORD_MAX, PASSWORD_MIN } from './profile-api-types';

type Field = 'currentPassword' | 'newPassword' | 'confirmPassword';
const FIELDS: readonly Field[] = ['currentPassword', 'newPassword', 'confirmPassword'];

type ChangePasswordDialogProps = {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
};

/** "Cambiar contraseña": actual, nueva y confirmación (`PATCH /me/password`). */
export function ChangePasswordDialog({ open, onClose, onChanged }: ChangePasswordDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title="Cambiar contraseña">
      <ChangePasswordForm onCancel={onClose} onChanged={onChanged} />
    </Dialog>
  );
}

function ChangePasswordForm({
  onCancel,
  onChanged,
}: {
  onCancel: () => void;
  onChanged: () => void;
}) {
  const id = useId();
  const [values, setValues] = useState<Record<Field, string>>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const change = useChangePassword();
  const fieldId = (field: Field) => `${id}-${field}`;

  const focusFirst = (fieldErrors: Partial<Record<Field, string>>) => {
    const first = FIELDS.find((field) => fieldErrors[field]);
    if (first) document.getElementById(fieldId(first))?.focus();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (change.isPending) return;
    setFormError(null);
    const { currentPassword, newPassword, confirmPassword } = values;
    const clientErrors: Partial<Record<Field, string>> = {};
    if (!currentPassword) clientErrors.currentPassword = 'Escribe tu contraseña actual.';
    if (newPassword.length < PASSWORD_MIN)
      clientErrors.newPassword = `Usa al menos ${PASSWORD_MIN} caracteres.`;
    else if (newPassword.length > PASSWORD_MAX)
      clientErrors.newPassword = `Usa como máximo ${PASSWORD_MAX} caracteres.`;
    if (confirmPassword !== newPassword)
      clientErrors.confirmPassword = 'Las contraseñas no coinciden.';
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      focusFirst(clientErrors);
      return;
    }
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: onChanged,
        onError: (failure) => {
          const result = accountFormErrors<Field>(failure, {
            passwordField: 'currentPassword',
            known: FIELDS,
          });
          setErrors(result.fieldErrors);
          setFormError(result.formError);
          focusFirst(result.fieldErrors);
        },
      },
    );
  };

  const field = (name: Field) => ({
    id: fieldId(name),
    type: 'password',
    value: values[name],
    onChange: (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
    error: errors[name],
  });

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4" aria-busy={change.isPending}>
      <AccountField
        {...field('currentPassword')}
        label="Contraseña actual"
        autoComplete="current-password"
      />
      <AccountField
        {...field('newPassword')}
        label="Contraseña nueva"
        autoComplete="new-password"
        hint={`Entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres.`}
      />
      <AccountField
        {...field('confirmPassword')}
        label="Confirma la contraseña nueva"
        autoComplete="new-password"
      />
      <p className="text-sm text-muted">
        Al cambiarla se cerrará la sesión en tus otros dispositivos.
      </p>
      {formError && <FormAlert>{formError}</FormAlert>}
      <DialogActions>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={change.isPending}>
          {change.isPending ? 'Guardando…' : 'Cambiar contraseña'}
        </Button>
      </DialogActions>
    </form>
  );
}
