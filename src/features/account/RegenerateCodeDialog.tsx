import { useRegenerateRecoveryCode } from '@/features/auth/queries';
import { RecoveryCode } from '@/features/auth/RecoveryCode';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { DialogActions, FormAlert } from './AccountField';
import { AccountErrorCode } from './profile-api-types';

type RegenerateCodeDialogProps = { open: boolean; onClose: () => void };

const ALREADY_REGISTERED_MESSAGE = 'Ya tienes cuenta: entras con tu correo y no necesitas código.';

/**
 * "Generar nuevo código" del invitado: avisa que el anterior deja de servir, lo genera
 * (`POST /me/recovery-code`) y lo muestra una sola vez con "Copiar".
 */
export function RegenerateCodeDialog({ open, onClose }: RegenerateCodeDialogProps) {
  const regenerate = useRegenerateRecoveryCode();
  const code = regenerate.data?.recoveryCode;

  const close = () => {
    // El código se muestra una sola vez: al cerrar se olvida.
    regenerate.reset();
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={code ? 'Tu nuevo código' : '¿Generar un código nuevo?'}
    >
      {code ? (
        <>
          <p className="font-semibold">El código anterior ya no sirve. Usa este para volver.</p>
          <RecoveryCode code={code} />
          <DialogActions>
            <Button onClick={close}>Listo, guardé mi código</Button>
          </DialogActions>
        </>
      ) : (
        <>
          <p className="text-lg">
            Tu código actual <strong>dejará de funcionar</strong>. Para volver a tu progreso solo
            servirá el nuevo, así que guárdalo bien.
          </p>
          {regenerate.error && (
            <FormAlert>
              {regenerate.error.code === AccountErrorCode.AlreadyRegistered
                ? ALREADY_REGISTERED_MESSAGE
                : regenerate.error.message}
            </FormAlert>
          )}
          <DialogActions>
            <Button variant="secondary" onClick={close}>
              Cancelar
            </Button>
            <Button onClick={() => regenerate.mutate()} disabled={regenerate.isPending}>
              {regenerate.isPending ? 'Generando…' : 'Generar nuevo código'}
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
