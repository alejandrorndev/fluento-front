/** Paso de la Bienvenida sin sesión: el inicio o "Tengo un código". */
export type AuthStep = 'welcome' | 'recover';

/**
 * Estado de navegación para abrir la Bienvenida directamente en "Tengo un código", que no tiene
 * ruta propia: `<Link to="/" state={RECOVER_WITH_CODE_STATE}>`.
 */
export const RECOVER_WITH_CODE_STATE = { authStep: 'recover' } as const;

/** Paso con el que empieza el `AuthGate` según el estado de la navegación. */
export function initialAuthStep(state: unknown): AuthStep {
  return typeof state === 'object' &&
    state !== null &&
    (state as { authStep?: unknown }).authStep === 'recover'
    ? 'recover'
    : 'welcome';
}
