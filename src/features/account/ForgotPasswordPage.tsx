import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { authLinkClasses } from '@/features/auth/auth-classes';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { LOGIN_PATH } from '@/features/auth/routes';
import { RECOVER_WITH_CODE_STATE } from '@/features/auth/recover-step';
import type { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { normalizeEmail, validateEmail, waitMinutes } from './credentials-form';
import { a11yProps, controlClasses } from './form-controls';
import { Field, FormError } from './form-field';
import { RESET_LINK_MINUTES } from './password-reset-api';
import { useRequestPasswordReset } from './password-reset-queries';

/** 429: el back limita los pedidos por IP y por correo. */
function tooManyRequestsMessage(error: ApiError): string {
  const minutes = waitMinutes(error.retryAfterSeconds ?? null);
  const wait =
    minutes === null ? 'unos minutos' : `${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`;
  return `Ya pediste varios enlaces. Espera ${wait} y vuelve a intentarlo.`;
}

const backToLogin = (
  <Link to={LOGIN_PATH} className={authLinkClasses}>
    ← Volver a iniciar sesión
  </Link>
);

/**
 * `/recuperar-contrasena` (pública, fuera del `AuthGate`): pide el correo y manda el enlace para
 * restablecer la contraseña. La respuesta no revela si el correo tiene cuenta.
 */
export function ForgotPasswordPage() {
  const id = useId();
  const emailId = `${id}-email`;
  const requestReset = useRequestPasswordReset();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (requestReset.isPending) return;
    const error = validateEmail(email);
    setEmailError(error);
    requestReset.reset();
    if (error) {
      document.getElementById(emailId)?.focus();
      return;
    }
    const normalized = normalizeEmail(email);
    requestReset.mutate({ email: normalized }, { onSuccess: () => setSentTo(normalized) });
  };

  if (sentTo) {
    return (
      <AuthScreen key="sent" focusTitle title="Revisa tu correo">
        <div className="flex flex-col gap-3" role="status">
          <span aria-hidden="true" className="text-5xl motion-safe:animate-pop">
            📬
          </span>
          <p className="text-lg font-semibold">
            Si hay una cuenta con <span className="font-extrabold break-all">{sentTo}</span>, te
            enviamos un enlace para restablecer tu contraseña. Caduca en {RESET_LINK_MINUTES}{' '}
            minutos.
          </p>
          <p className="rounded-2xl border-2 border-gold-fill/60 bg-gold-fill/15 p-3 font-bold">
            Revisa también tu carpeta de spam.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <ButtonLink to={LOGIN_PATH} className="min-h-12 w-full text-lg">
            Volver a iniciar sesión
          </ButtonLink>
          <Button
            variant="secondary"
            onClick={() => {
              setSentTo(null);
              requestReset.reset();
            }}
          >
            Usar otro correo
          </Button>
        </div>
      </AuthScreen>
    );
  }

  const formError = requestReset.error
    ? requestReset.error.statusCode === 429
      ? tooManyRequestsMessage(requestReset.error)
      : requestReset.error.message
    : null;

  return (
    <AuthScreen
      key="form"
      title="¿Olvidaste tu contraseña?"
      subtitle="Escribe el correo de tu cuenta y te enviaremos un enlace para crear una nueva."
      footer={
        <>
          <p className="text-sm font-semibold text-muted">
            ¿Tienes tu código de recuperación? También puedes entrar con él.
          </p>
          <Link to="/" state={RECOVER_WITH_CODE_STATE} className={authLinkClasses}>
            Entrar con mi código
          </Link>
          {backToLogin}
        </>
      }
    >
      <form
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-4"
        aria-busy={requestReset.isPending}
      >
        <Field id={emailId} label="Correo" error={emailError}>
          <input
            {...a11yProps(emailId, emailError)}
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nombre@ejemplo.com"
            className={controlClasses}
          />
        </Field>
        {formError && <FormError>{formError}</FormError>}
        <Button type="submit" disabled={requestReset.isPending} className="min-h-12 w-full text-lg">
          {requestReset.isPending ? 'Enviando…' : 'Enviarme el enlace'}
        </Button>
      </form>
    </AuthScreen>
  );
}
