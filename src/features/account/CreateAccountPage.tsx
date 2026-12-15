import { useLocation, useNavigate } from 'react-router';
import { useSession } from '@/features/auth/queries';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { Skeleton } from '@/shared/ui/Skeleton';
import { CreateAccountForm } from './CreateAccountForm';
import { returnPath } from './open-create-account';

/**
 * `/account/create` (dentro del `AuthGate`): un invitado convierte su sesión en una cuenta con
 * correo y contraseña. Al terminar sale el aviso del logro 🔐 y se vuelve a la página de origen.
 * Un usuario ya registrado ve que su cuenta existe.
 */
export function CreateAccountPage() {
  const session = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const back = returnPath(location.state);
  const leave = () => void navigate(back, { replace: true });

  return (
    <section className="mx-auto flex w-full max-w-lg flex-col gap-6">
      <h1 className="text-3xl font-extrabold text-primary">Crea tu cuenta</h1>
      {session.status === 'loading' ? (
        <Card aria-busy="true" className="flex flex-col gap-4">
          <span className="sr-only">Cargando…</span>
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </Card>
      ) : session.isRegistered ? (
        <Card className="flex flex-col gap-4">
          <p className="text-lg font-bold">
            <span aria-hidden="true">🔐 </span>Ya tienes una cuenta
            {session.user?.email ? ` con ${session.user.email}` : ''}.
          </p>
          <p className="text-muted">Tu progreso está guardado.</p>
          <ButtonLink to={back} variant="secondary" className="self-start">
            Volver
          </ButtonLink>
        </Card>
      ) : (
        <Card className="flex flex-col gap-5">
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="text-4xl">
              🔐
            </span>
            <p className="font-semibold text-muted">
              Guarda el progreso{session.user ? ` de ${session.user.name}` : ''} y entra desde
              cualquier dispositivo con tu correo y contraseña. No perderás nada de lo que llevas.
            </p>
          </div>
          <CreateAccountForm onCreated={leave} onCancel={leave} />
        </Card>
      )}
    </section>
  );
}
