import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { CREATE_ACCOUNT_PATH } from './account-paths';

/** Estado de navegación de `/account/create`: a dónde volver al terminar o cancelar. */
export type CreateAccountState = { from?: string };

/** Destino de vuelta guardado en el estado, o el panel. Solo rutas internas. */
export function returnPath(state: unknown): string {
  const from = (state as CreateAccountState | null)?.from;
  return typeof from === 'string' && from.startsWith('/') && from !== CREATE_ACCOUNT_PATH
    ? from
    : '/';
}

/**
 * Devuelve `openCreateAccount()`: lleva a `/account/create` recordando la página actual, a la
 * que se vuelve al crear la cuenta o al cancelar.
 */
export function useOpenCreateAccount() {
  const navigate = useNavigate();
  const location = useLocation();
  return useCallback(() => {
    const state: CreateAccountState = { from: location.pathname + location.search };
    void navigate(CREATE_ACCOUNT_PATH, { state });
  }, [navigate, location.pathname, location.search]);
}
