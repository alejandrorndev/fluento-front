import { PASSWORD_MIN } from './api-types';
import { passwordStrength, strengthLabels, strengthLevel } from './password-strength';

const barColor: Record<number, string> = {
  0: 'bg-error',
  1: 'bg-error',
  2: 'bg-gold-fill',
  3: 'bg-success',
};

/**
 * Indicador simple de fuerza: tres barras y una palabra. El texto es lo que cuenta para el lector
 * de pantalla (va enlazado al campo con `aria-describedby`); las barras son decorativas.
 */
export function PasswordStrengthMeter({ id, password }: { id: string; password: string }) {
  const strength = passwordStrength(password);
  const level = strengthLevel[strength];
  return (
    <div id={id} className="flex items-center gap-3" aria-live="polite">
      <div aria-hidden="true" className="flex w-28 shrink-0 gap-1">
        {[1, 2, 3].map((segment) => (
          <span
            key={segment}
            className={`h-2 flex-1 rounded-full ${
              strength !== 'empty' && segment <= Math.max(level, 1) ? barColor[level] : 'bg-border'
            }`}
          />
        ))}
      </div>
      <p className="min-w-0 text-sm font-semibold text-muted">
        {strength === 'empty' ? (
          `Usa al menos ${PASSWORD_MIN} caracteres; mezcla letras, números y símbolos.`
        ) : (
          <>
            <span className="sr-only">Seguridad de la contraseña: </span>
            {strengthLabels[strength]}
          </>
        )}
      </p>
    </div>
  );
}
