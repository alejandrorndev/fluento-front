import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { DialogActions, FormAlert } from './AccountField';
import { useLogoutAll } from './account-queries';

type LogoutAllDialogProps = { open: boolean; registered: boolean; onClose: () => void };

/** Confirmación de "Cerrar sesión en todos los dispositivos" (`POST /auth/logout-all`). */
export function LogoutAllDialog({ open, registered, onClose }: LogoutAllDialogProps) {
  const logoutAll = useLogoutAll();

  const close = () => {
    logoutAll.reset();
    onClose();
  };

  return (
    <Dialog open={open} onClose={close} title="¿Cerrar sesión en todos los dispositivos?">
      <p className="text-lg">
        Se cerrará la sesión aquí y en cualquier otro navegador donde hayas entrado.
      </p>
      <p className="text-muted">
        {registered
          ? 'Para volver, entra con tu correo y tu contraseña.'
          : 'Sin cuenta, para volver necesitarás tu código de recuperación.'}
      </p>
      {logoutAll.error && <FormAlert>{logoutAll.error.message}</FormAlert>}
      <DialogActions>
        <Button variant="secondary" onClick={close}>
          Cancelar
        </Button>
        <Button onClick={() => logoutAll.mutate()} disabled={logoutAll.isPending}>
          {logoutAll.isPending ? 'Cerrando…' : 'Cerrar todas'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
