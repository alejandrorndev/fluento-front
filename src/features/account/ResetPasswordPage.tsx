import { useEffect, useId, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { authLinkClasses } from '@/features/auth/auth-classes';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { LOGIN_PATH } from '@/features/auth/routes';
import { type ApiError, validationDetails } from '@/shared/api/api-error';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Button } from '@/shared/ui/Button';
import { FORGOT_PASSWORD_PATH } from './account-paths';
import { LoginErrorCode } from './api-types';
import {
  tooManyAttemptsMessage,
  validateNewPassword,
  type NewPasswordErrors,
  type NewPasswordValues,
} from './credentials-form';
import { a11yProps, controlClasses } from './form-controls';
import { Field, FormError } from './form-field';
import { PASSWORD_RESET_TOKEN_INVALID, RESET_LINK_MINUTES } from './password-reset-api';
import { useConfirmPasswordReset, useVerifyPasswordReset } from './password-reset-queries';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

type PasswordField = keyof NewPasswordValues;
const FIELDS: readonly PasswordField[] = ['password', 'confirm'];

const backToLogin = (
  <Link to={LOGIN_PATH} className={authLinkClasses}>
    ← Volver a iniciar sesión
  </Link>
);

/** Lee el token del enlace (`?token=…`). */
function tokenFrom(search: string): string | null {
  return new URLSearchParams(search).get('token')?.trim() || null;
}

/** Un 400 de validación del back sobre `newPassword` va al campo; el resto, al formulario. */
function serverErrors(error: ApiError): { fields: NewPasswordErrors; form: string | null } {
  if (error.statusCode === 429) return { fields: {}, form: tooManyAttemptsMessage(error) };
  const detail = validationDetails(error).find((item) => item.field === 'newPassword');
  if (error.code === LoginErrorCode.Validation && detail) {
    return { fields: { password: detail.messages.join(' ') }, form: null };
  }
  return { fields: {}, form: error.message };
}

/**
 * `/restablecer-contrasena?token=…` (pública, fuera del `AuthGate`): destino del enlace del correo.
 * Al montarse guarda el token y lo quita de la URL (no queda en el historial ni se comparte al
 * copiar la dirección), y lo comprueba con el back antes de mostrar el formulario: un enlace ya
 * usado o caducado va directo al aviso. Pide la contraseña nueva; al terminar, el back cierra todas
 * las sesiones y se entra de nuevo desde el login.
 */
export function ResetPasswordPage() {
  const id = useId();
  const location = useLocation();
  const navigate = useNavigate();
  const [token] = useState(() => tokenFrom(location.search));
  const verify = useVerifyPasswordReset(token);
  const confirm = useConfirmPasswordReset();
  const [values, setValues] = useState<NewPasswordValues>({ password: '', confirm: '' });
  const [submitted, setSubmitted] = useState(false);
  const [server, setServer] = useState<{ fields: NewPasswordErrors; form: string | null }>({
    fields: {},
    form: null,
  });

  // `replace`: en el navegador es `history.replaceState`, así el token no queda en el historial.
  const hasTokenInUrl = new URLSearchParams(location.search).has('token');
  useEffect(() => {
    if (hasTokenInUrl) void navigate({ pathname: location.pathname }, { replace: true });
  }, [hasTokenInUrl, location.pathname, navigate]);

  if (!token) {
    return (
      <AuthScreen key="missing" title="Falta el enlace" footer={backToLogin}>
        <p className="text-lg font-semibold">
          Para crear una contraseña nueva, abre el enlace que te enviamos por correo. Si no lo
          tienes o ya caducó, pide otro.
        </p>
        <ButtonLink to={FORGOT_PASSWORD_PATH} className="min-h-12 w-full text-lg">
          Pedir un enlace
        </ButtonLink>
      </AuthScreen>
    );
  }

  if (confirm.isSuccess) {
    return (
      <AuthScreen key="done" focusTitle title="¡Listo! Tu contraseña cambió.">
        <div role="status" className="flex flex-col gap-3">
          <span aria-hidden="true" className="text-5xl motion-safe:animate-pop">
            🔐
          </span>
          <p className="text-lg font-semibold">Inicia sesión con la nueva.</p>
          <p className="text-muted">Por seguridad, cerramos la sesión en todos tus dispositivos.</p>
        </div>
        <ButtonLink to={LOGIN_PATH} replace className="min-h-12 w-full text-lg">
          Iniciar sesión
        </ButtonLink>
      </AuthScreen>
    );
  }

  // `confirm` también puede responder que el token no sirve (p. ej. caducó tras comprobarlo).
  if (
    verify.error?.code === PASSWORD_RESET_TOKEN_INVALID ||
    confirm.error?.code === PASSWORD_RESET_TOKEN_INVALID
  ) {
    return (
      <AuthScreen
        key="invalid"
        focusTitle
        title="El enlace no es válido o ya caducó"
        footer={backToLogin}
      >
        <p role="alert" className="text-lg font-semibold">
          Los enlaces sirven una sola vez y duran {RESET_LINK_MINUTES} minutos. Pide uno nuevo y
          ábrelo desde el correo más reciente.
        </p>
        <ButtonLink to={FORGOT_PASSWORD_PATH} className="min-h-12 w-full text-lg">
          Pedir otro enlace
        </ButtonLink>
      </AuthScreen>
    );
  }

  // Misma `key` y mismo título que el formulario: al llegar el 204 solo cambia el contenido de la
  // tarjeta, sin volver a animarla.
  if (verify.isPending || verify.isFetching) {
    return (
      <AuthScreen key="form" title="Crea una contraseña nueva" footer={backToLogin}>
        <p role="status" aria-busy="true" className="text-lg font-semibold text-muted">
          Comprobando el enlace…
        </p>
      </AuthScreen>
    );
  }

  if (verify.isError) {
    const rateLimited = verify.error.statusCode === 429;
    return (
      <AuthScreen
        key="verify-error"
        focusTitle
        title={rateLimited ? 'Espera un momento' : 'No pudimos comprobar el enlace'}
        footer={backToLogin}
      >
        <p role="alert" className="text-lg font-semibold">
          {rateLimited ? tooManyAttemptsMessage(verify.error) : verify.error.message}
        </p>
        <Button onClick={() => void verify.refetch()} className="min-h-12 w-full text-lg">
          Reintentar
        </Button>
      </AuthScreen>
    );
  }

  const fieldId = (field: PasswordField) => `${id}-${field}`;
  const strengthId = `${fieldId('password')}-strength`;
  const clientErrors = submitted ? validateNewPassword(values) : {};
  const errors: NewPasswordErrors = { ...server.fields, ...clientErrors };

  const change = (field: PasswordField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setServer((current) => ({ fields: { ...current.fields, [field]: undefined }, form: null }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (confirm.isPending) return;
    setSubmitted(true);
    setServer({ fields: {}, form: null });
    const found = validateNewPassword(values);
    const first = FIELDS.find((field) => found[field]);
    if (first) {
      document.getElementById(fieldId(first))?.focus();
      return;
    }
    confirm.mutate(
      { token, newPassword: values.password },
      {
        onError: (error) => {
          if (error.code === PASSWORD_RESET_TOKEN_INVALID) return;
          const next = serverErrors(error);
          setServer(next);
          if (next.fields.password) document.getElementById(fieldId('password'))?.focus();
        },
      },
    );
  };

  return (
    <AuthScreen
      key="form"
      title="Crea una contraseña nueva"
      subtitle="Elige una que no uses en otros sitios."
      footer={backToLogin}
    >
      <form
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-4"
        aria-busy={confirm.isPending}
      >
        <Field
          id={fieldId('password')}
          label="Contraseña nueva"
          error={errors.password}
          after={<PasswordStrengthMeter id={strengthId} password={values.password} />}
        >
          <input
            {...a11yProps(fieldId('password'), errors.password, strengthId)}
            type="password"
            name="new-password"
            autoComplete="new-password"
            value={values.password}
            onChange={(event) => change('password', event.target.value)}
            className={controlClasses}
          />
        </Field>
        <Field id={fieldId('confirm')} label="Repite la contraseña" error={errors.confirm}>
          <input
            {...a11yProps(fieldId('confirm'), errors.confirm)}
            type="password"
            name="confirm-password"
            autoComplete="new-password"
            value={values.confirm}
            onChange={(event) => change('confirm', event.target.value)}
            className={controlClasses}
          />
        </Field>
        {server.form && <FormError>{server.form}</FormError>}
        <Button type="submit" disabled={confirm.isPending} className="min-h-12 w-full text-lg">
          {confirm.isPending ? 'Guardando…' : 'Guardar contraseña'}
        </Button>
      </form>
    </AuthScreen>
  );
}
