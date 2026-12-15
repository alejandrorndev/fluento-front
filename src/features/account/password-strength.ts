import { PASSWORD_MIN } from './api-types';

export type PasswordStrength = 'empty' | 'short' | 'weak' | 'medium' | 'strong';

/**
 * Indicador de fuerza simple, solo orientativo (el back solo exige 8 a 128 caracteres).
 * Suma un punto por cada rasgo: 12 o más caracteres, mayúsculas y minúsculas, números y símbolos.
 */
export function passwordStrength(password: string): PasswordStrength {
  if (password.length === 0) return 'empty';
  if (password.length < PASSWORD_MIN) return 'short';
  const score = [
    password.length >= 12,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
  if (score >= 3) return 'strong';
  if (score >= 1) return 'medium';
  return 'weak';
}

export const strengthLabels: Record<PasswordStrength, string> = {
  empty: '',
  short: `Muy corta: usa al menos ${PASSWORD_MIN} caracteres`,
  weak: 'Débil',
  medium: 'Aceptable',
  strong: 'Fuerte',
};

/** Segmentos llenos (de 3) por nivel. */
export const strengthLevel: Record<PasswordStrength, number> = {
  empty: 0,
  short: 0,
  weak: 1,
  medium: 2,
  strong: 3,
};
