import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { AccountField, DialogActions, FormAlert } from './AccountField';
import { accountFormErrors } from './account-errors';
import { useDeleteAccount } from './account-queries';
import { DELETE_CONFIRM_WORD, type DeleteAccountDto } from './profile-api-types';

type DeleteAccountDialogProps = {
  open: boolean;
  registered: boolean;
  onClose: () => void;
};

/**
 * Confirmación fuerte de "Borrar cuenta" (`DELETE /me`): el registrado escribe su contraseña y el
 * invitado escribe "BORRAR". Al terminar se vacía la caché y se vuelve a la Bienvenida.
 */
export function DeleteAccountDialog({ open, registered, onClose }: DeleteAccountDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title="¿Borrar tu cuenta?">
      <DeleteAccountForm registered={registered} onCancel={onClose} />
    </Dialog>
  );
}

function DeleteAccountForm({
  registered,
  onCancel,
}: {
  registered: boolean;
  onCancel: () => void;
}) {
  const id = useId();
  const inputId = `${id}-confirm`;
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const remove = useDeleteAccount();

  const fail = (message: string) => {
    setError(message);
    document.getElementById(inputId)?.focus();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (remove.isPending) return;
    setFormError(null);
    let body: DeleteAccountDto;
    if (registered) {
      if (!value) return fail('Escribe tu contraseña.');
      body = { password: value };
    } else {
      if (value.trim() !== DELETE_CONFIRM_WORD)
        return fail(`Escribe ${DELETE_CONFIRM_WORD} en mayúsculas para confirmar.`);
      body = { confirm: DELETE_CONFIRM_WORD };
    }
    setError(undefined);
    remove.mutate(body, {
      onError: (failure) => {
        const result = accountFormErrors<'password' | 'confirm'>(failure, {
          passwordField: 'password',
          known: ['password', 'confirm'],
        });
        const fieldError = result.fieldErrors.password ?? result.fieldErrors.confirm;
        if (fieldError) fail(fieldError);
        setFormError(result.formError);
      },
    });
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4" aria-busy={remove.isPending}>
      <div className="rounded-2xl border-2 border-error/50 bg-error/10 p-4 text-foreground">
        <p className="font-extrabold text-error">
          <span aria-hidden="true">⚠️ </span>Se borrará todo tu progreso.
        </p>
        <p className="mt-1">
          Palabras, repasos, puntos, racha, logros, lecciones, diálogos e historias desaparecen para
          siempre. No se puede deshacer.
        </p>
      </div>
      {registered ? (
        <AccountField
          id={inputId}
          label="Escribe tu contraseña para confirmar"
          type="password"
          autoComplete="current-password"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          error={error}
        />
      ) : (
        <AccountField
          id={inputId}
          label={`Escribe ${DELETE_CONFIRM_WORD} para confirmar`}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          error={error}
        />
      )}
      {formError && <FormAlert>{formError}</FormAlert>}
      <DialogActions>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" disabled={remove.isPending}>
          {remove.isPending ? 'Borrando…' : 'Borrar mi cuenta'}
        </Button>
      </DialogActions>
    </form>
  );
}
