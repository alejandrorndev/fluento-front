import { useId, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { authLinkClasses } from '@/features/auth/auth-classes';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { useSession } from '@/features/auth/queries';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { FORGOT_PASSWORD_PATH } from './account-paths';
import { loginErrorMessage, normalizeEmail, validateEmail } from './credentials-form';
import { Field, FormError } from './form-field';
import { a11yProps, controlClasses } from './form-controls';
import { useLogin } from './login-queries';

type LoginErrors = { email?: string; password?: string };

/**
 * `/login`: pantalla completa con la marca, fuera del `AuthGate`. Pide correo y contraseña.
 * Si en este navegador hay un invitado, avisa antes de que perderá su progreso (sigue en el back y
 * se recupera con su código, pero esta sesión se cierra).
 */
export function LoginPage() {
  const id = useId();
  const navigate = useNavigate();
  const session = useSession();
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<LoginErrors>({});
  const [confirmOpen, setConfirmOpen] = useState(false);

  const emailId = `${id}-email`;
  const passwordId = `${id}-password`;
  const guestName = session.isGuest ? session.user?.name : null;

  const doLogin = () => {
    setConfirmOpen(false);
    login.mutate(
      { email: normalizeEmail(email), password },
      { onSuccess: () => void navigate('/', { replace: true }) },
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (login.isPending) return;
    const next: LoginErrors = {};
    const emailError = validateEmail(email);
    if (emailError) next.email = emailError;
    if (!password) next.password = 'Escribe tu contraseña.';
    setErrors(next);
    login.reset();
    if (next.email || next.password) {
      document.getElementById(next.email ? emailId : passwordId)?.focus();
      return;
    }
    if (guestName) {
      setConfirmOpen(true);
      return;
    }
    doLogin();
  };

  return (
    <AuthScreen
      title="Inicia sesión"
      subtitle="Entra con el correo y la contraseña de tu cuenta."
      footer={
        <Link to="/" className={authLinkClasses}>
          Volver al inicio
        </Link>
      }
    >
      <form
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-4"
        aria-busy={login.isPending}
      >
        <Field id={emailId} label="Correo" error={errors.email}>
          <input
            {...a11yProps(emailId, errors.email)}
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
        <Field
          id={passwordId}
          label="Contraseña"
          error={errors.password}
          after={
            <Link
              to={FORGOT_PASSWORD_PATH}
              className="-my-2 inline-flex min-h-11 items-center self-end rounded-lg px-1 text-sm font-bold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              ¿Olvidaste tu contraseña?
            </Link>
          }
        >
          <input
            {...a11yProps(passwordId, errors.password)}
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={controlClasses}
          />
        </Field>
        {login.error && <FormError>{loginErrorMessage(login.error)}</FormError>}
        <Button type="submit" disabled={login.isPending} className="w-full">
          {login.isPending ? 'Entrando…' : 'Iniciar sesión'}
        </Button>
      </form>

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="¿Entrar con otra cuenta?"
      >
        <p className="text-lg font-bold">Perderás el progreso de {guestName}.</p>
        <p className="text-muted">
          Este navegador tiene una sesión de invitado. Si entras con tu cuenta, solo podrás volver a
          ese progreso con su código de recuperación.
        </p>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={doLogin}>
            Entrar de todos modos
          </Button>
        </div>
      </Dialog>
    </AuthScreen>
  );
}
