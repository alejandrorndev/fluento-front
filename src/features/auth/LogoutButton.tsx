import { useState, type ReactNode } from 'react';
import { CREATE_ACCOUNT_PATH } from '@/features/account/account-paths';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import type { ButtonVariant } from '@/shared/ui/button-classes';
import { Dialog } from '@/shared/ui/Dialog';
import { useLogout, useSession } from './queries';

type LogoutButtonProps = {
  variant?: ButtonVariant;
  className?: string;
  children?: ReactNode;
  onLoggedOut?: () => void;
  /** Al ir a "Crear cuenta" desde el aviso del invitado (p. ej. para cerrar la hoja "Más"). */
  onNavigate?: () => void;
  /**
   * "Crear cuenta" del aviso del invitado como acción propia (p. ej. abrir un diálogo) en vez del
   * enlace a `CREATE_ACCOUNT_PATH`.
   */
  onCreateAccount?: () => void;
};

const GUEST_LOGOUT_WARNING =
  'Sin cuenta, necesitarás tu código de recuperación para volver. ¿Salir?';

/**
 * "Cerrar sesión". A un invitado le avisa antes de que necesitará su código para volver (y le
 * ofrece crear su cuenta); a un registrado lo saca directo. Al terminar se vacía la caché y el `AuthGate` muestra la Bienvenida.
 */
export function LogoutButton({
  variant = 'secondary',
  className = '',
  children = 'Cerrar sesión',
  onLoggedOut,
  onNavigate,
  onCreateAccount,
}: LogoutButtonProps) {
  const { isGuest } = useSession();
  const logout = useLogout();
  const [confirming, setConfirming] = useState(false);

  const run = () =>
    logout.mutate(undefined, {
      onSuccess: () => {
        setConfirming(false);
        onLoggedOut?.();
      },
    });
  const close = () => {
    setConfirming(false);
    logout.reset();
  };

  return (
    <>
      <Button
        variant={variant}
        className={className}
        disabled={logout.isPending}
        onClick={() => (isGuest ? setConfirming(true) : run())}
      >
        {logout.isPending && !confirming ? 'Cerrando sesión…' : children}
      </Button>
      {logout.error && !confirming && (
        <p role="alert" className="font-semibold text-error">
          {logout.error.message}
        </p>
      )}
      <Dialog open={confirming} onClose={close} title="¿Cerrar sesión?">
        <p className="text-lg">{GUEST_LOGOUT_WARNING}</p>
        {logout.error && (
          <p role="alert" className="font-semibold text-error">
            {logout.error.message}
          </p>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={close}>
            Cancelar
          </Button>
          {onCreateAccount ? (
            <Button
              variant="secondary"
              onClick={() => {
                close();
                onCreateAccount();
              }}
            >
              Crear cuenta
            </Button>
          ) : (
            <ButtonLink
              to={CREATE_ACCOUNT_PATH}
              variant="secondary"
              onClick={() => {
                close();
                onNavigate?.();
              }}
            >
              Crear cuenta
            </ButtonLink>
          )}
          <Button variant="danger" onClick={run} disabled={logout.isPending}>
            {logout.isPending ? 'Saliendo…' : 'Salir'}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
