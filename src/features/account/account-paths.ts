/** Ruta del alta de cuenta (corte 15). El login usa `LOGIN_PATH` de `@/features/auth/routes`. */
export const CREATE_ACCOUNT_PATH = '/account/create';

/** Pedir el enlace para restablecer la contraseña por correo (fase 6, pública). */
export const FORGOT_PASSWORD_PATH = '/recuperar-contrasena';

/** Destino del enlace del correo: `?token=…` (fase 6, pública). */
export const RESET_PASSWORD_PATH = '/restablecer-contrasena';
