import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '@/shared/ui/Button';
import { NAME_MAX, NAME_MIN, type GuestCreatedDto } from './api-types';
import { authErrorMessage } from './auth-errors';
import { authInputClasses, authLinkClasses } from './auth-classes';
import { AuthScreen } from './AuthScreen';
import { useClaimDefaultUser, useCreateGuest, useDefaultUser } from './queries';
import { LOGIN_PATH } from './routes';

type WelcomeScreenProps = {
  /** El invitado ya se creó: toca mostrar su código. */
  onGuestCreated: (created: GuestCreatedDto) => void;
  /** "Tengo un código". */
  onHaveCode: () => void;
};

const NAME_ERROR = `Escribe un nombre de ${NAME_MIN} a ${NAME_MAX} letras.`;

/** Bienvenida sin sesión: nombre y "Empezar", o volver con un código, una cuenta o el usuario fijo. */
export function WelcomeScreen({ onGuestCreated, onHaveCode }: WelcomeScreenProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const createGuest = useCreateGuest();
  const defaultUser = useDefaultUser();
  const claim = useClaimDefaultUser();
  const busy = createGuest.isPending || claim.isPending;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < NAME_MIN || trimmed.length > NAME_MAX) {
      setNameError(NAME_ERROR);
      return;
    }
    setNameError(null);
    createGuest.mutate(trimmed, { onSuccess: onGuestCreated });
  };

  const fieldError = nameError ?? (createGuest.error ? authErrorMessage(createGuest.error) : null);
  const defaultName = defaultUser.data?.available ? defaultUser.data.name : null;

  return (
    <AuthScreen
      title="¿Cómo te llamas?"
      subtitle="Aprende inglés jugando, a tu ritmo."
      footer={
        <>
          <button type="button" onClick={onHaveCode} className={authLinkClasses}>
            Tengo un código
          </button>
          <Link to={LOGIN_PATH} className={authLinkClasses}>
            Ya tengo cuenta
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label htmlFor={inputId} className="font-bold">
            Tu nombre
          </label>
          <input
            id={inputId}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={NAME_MAX + 10}
            autoComplete="given-name"
            placeholder="p. ej. Ana"
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? errorId : undefined}
            className={authInputClasses}
          />
          {fieldError && (
            <p id={errorId} role="alert" className="font-semibold text-error">
              {fieldError}
            </p>
          )}
        </div>
        <Button type="submit" disabled={busy} className="min-h-12 text-lg">
          {createGuest.isPending ? 'Creando…' : 'Empezar'}
        </Button>
      </form>

      {defaultName && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3 text-sm font-bold text-muted" aria-hidden="true">
            <span className="h-0.5 flex-1 rounded-full bg-border" />o
            <span className="h-0.5 flex-1 rounded-full bg-border" />
          </div>
          <Button variant="secondary" disabled={busy} onClick={() => claim.mutate()}>
            {claim.isPending ? 'Entrando…' : `Continuar como ${defaultName}`}
          </Button>
          {claim.error && (
            <p role="alert" className="font-semibold text-error">
              {authErrorMessage(claim.error)}
            </p>
          )}
        </div>
      )}
    </AuthScreen>
  );
}
