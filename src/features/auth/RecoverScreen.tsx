import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/shared/ui/Button';
import { AuthErrorCode, type SessionUserDto } from './api-types';
import { authErrorMessage } from './auth-errors';
import { authInputClasses, authLinkClasses } from './auth-classes';
import { AuthScreen } from './AuthScreen';
import { useRecover } from './queries';
import { normalizeRecoveryCode, tooManyAttemptsMessage } from './recovery-code';

const INVALID_CODE_MESSAGE = 'Ese código no es válido';

type RecoverScreenProps = {
  /** "Volver" a la Bienvenida. */
  onBack: () => void;
  /** Tras abrir la sesión (la caché ya tiene al usuario y el `AuthGate` muestra la app). */
  onSuccess?: (user: SessionUserDto) => void;
};

/**
 * "Tengo un código": vuelve al progreso de un invitado con su código de recuperación. Acepta el
 * código con mayúsculas, tildes, espacios o guiones bajos (se normaliza antes de enviarlo).
 */
export function RecoverScreen({ onBack, onSuccess }: RecoverScreenProps) {
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const [code, setCode] = useState('');
  const [emptyError, setEmptyError] = useState(false);
  const recover = useRecover();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeRecoveryCode(code);
    if (!normalized) {
      setEmptyError(true);
      return;
    }
    setEmptyError(false);
    recover.mutate(normalized, { onSuccess: ({ user }) => onSuccess?.(user) });
  };

  const error = emptyError
    ? 'Escribe tu código.'
    : recover.error
      ? recover.error.code === AuthErrorCode.InvalidRecoveryCode
        ? INVALID_CODE_MESSAGE
        : recover.error.statusCode === 429
          ? tooManyAttemptsMessage(recover.error)
          : authErrorMessage(recover.error)
      : null;

  return (
    <AuthScreen
      title="Vuelve con tu código"
      subtitle="Es el código que guardaste al empezar."
      footer={
        <button type="button" onClick={onBack} className={authLinkClasses}>
          ← Volver
        </button>
      }
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label htmlFor={inputId} className="font-bold">
            Código de recuperación
          </label>
          <input
            id={inputId}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            translate="no"
            placeholder="luna-tigre-sol-4721"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${hintId} ${errorId}` : hintId}
            className={`${authInputClasses} font-mono`}
          />
          <p id={hintId} className="text-sm text-muted">
            Tres palabras y cuatro números, por ejemplo luna-tigre-sol-4721.
          </p>
          {error && (
            <p id={errorId} role="alert" className="font-semibold text-error">
              {error}
            </p>
          )}
        </div>
        <Button type="submit" disabled={recover.isPending} className="min-h-12 text-lg">
          {recover.isPending ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
    </AuthScreen>
  );
}
