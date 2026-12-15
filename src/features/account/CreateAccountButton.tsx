import type { ReactNode } from 'react';
import { useLocation } from 'react-router';
import type { ButtonVariant } from '@/shared/ui/button-classes';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { CREATE_ACCOUNT_PATH } from './account-paths';
import type { CreateAccountState } from './open-create-account';

type CreateAccountButtonProps = {
  variant?: ButtonVariant;
  className?: string;
  children?: ReactNode;
};

/**
 * Enlace con aspecto de botón a `/account/create`. Recuerda la página actual para volver a ella
 * al terminar. Pensado para invitados (perfil → Cuenta, aviso del panel).
 */
export function CreateAccountButton({
  variant = 'primary',
  className,
  children = 'Crear cuenta',
}: CreateAccountButtonProps) {
  const location = useLocation();
  const state: CreateAccountState = { from: location.pathname + location.search };
  return (
    <ButtonLink to={CREATE_ACCOUNT_PATH} state={state} variant={variant} className={className}>
      {children}
    </ButtonLink>
  );
}
