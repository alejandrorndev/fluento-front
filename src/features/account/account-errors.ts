import { type ApiError, validationDetails } from '@/shared/api/api-error';
import { AccountErrorCode } from './profile-api-types';

export const WRONG_PASSWORD_MESSAGE = 'La contraseña actual no es correcta.';
export const EMAIL_TAKEN_MESSAGE = 'Ese correo ya lo usa otra cuenta.';
export const NOT_REGISTERED_MESSAGE =
  'Esta opción es solo para cuentas con correo. Crea tu cuenta primero.';
export const VALIDATION_MESSAGE = 'Revisa los datos e inténtalo de nuevo.';

/** Errores de un formulario de cuenta: por campo y uno general. */
export type FormErrors<F extends string> = {
  fieldErrors: Partial<Record<F, string>>;
  formError: string | null;
};

/**
 * Traduce un error de la API de cuenta.
 * `passwordField` y `emailField` dicen en qué campo se muestran `WRONG_PASSWORD` y `EMAIL_TAKEN`;
 * los detalles de validación se reparten por nombre de campo y lo que no encaja va al mensaje general.
 */
export function accountFormErrors<F extends string>(
  error: ApiError,
  fields: { passwordField?: F; emailField?: F; known: readonly F[] },
): FormErrors<F> {
  const fieldErrors: Partial<Record<F, string>> = {};
  switch (error.code) {
    case AccountErrorCode.WrongPassword:
      if (fields.passwordField) {
        fieldErrors[fields.passwordField] = WRONG_PASSWORD_MESSAGE;
        return { fieldErrors, formError: null };
      }
      return { fieldErrors, formError: WRONG_PASSWORD_MESSAGE };
    case AccountErrorCode.EmailTaken:
      if (fields.emailField) {
        fieldErrors[fields.emailField] = EMAIL_TAKEN_MESSAGE;
        return { fieldErrors, formError: null };
      }
      return { fieldErrors, formError: EMAIL_TAKEN_MESSAGE };
    case AccountErrorCode.NotRegistered:
      return { fieldErrors, formError: NOT_REGISTERED_MESSAGE };
    case AccountErrorCode.Validation: {
      const loose: string[] = [];
      for (const detail of validationDetails(error)) {
        const field = fields.known.find((known) => known === detail.field);
        const message = detail.messages.join(' ');
        if (field) fieldErrors[field] = message;
        else loose.push(message);
      }
      const anyField = Object.keys(fieldErrors).length > 0;
      return {
        fieldErrors,
        formError: loose.length > 0 ? loose.join(' ') : anyField ? null : VALIDATION_MESSAGE,
      };
    }
    default:
      return { fieldErrors, formError: error.message };
  }
}

/** Formato de correo razonable (el back valida con `IsEmail`). */
export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
