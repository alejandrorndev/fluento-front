import { useId, useState, type ReactNode } from 'react';
import { LogoutButton } from '@/features/auth/LogoutButton';
import type { SessionUserDto } from '@/features/auth/api-types';
import { useSession } from '@/features/auth/queries';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ChangeEmailDialog } from './ChangeEmailDialog';
import { ChangePasswordDialog } from './ChangePasswordDialog';
import { CreateAccountButton } from './CreateAccountButton';
import { DeleteAccountDialog } from './DeleteAccountDialog';
import { LogoutAllDialog } from './LogoutAllDialog';
import { NameEditor } from './NameEditor';
import { RegenerateCodeDialog } from './RegenerateCodeDialog';

type OpenDialog = 'email' | 'password' | 'code' | 'logout-all' | 'delete' | null;

/**
 * Perfil → "Cuenta": nombre, correo y contraseña (registrado) o crear cuenta y código
 * (invitado), sesiones y la zona de peligro con "Borrar cuenta". Vive dentro del `AuthGate`.
 */
export function AccountSection() {
  // Tras cerrar sesión o borrar la cuenta `user` queda en null un instante, hasta que el
  // `AuthGate` cambia a la Bienvenida: no se pinta nada.
  const { user } = useSession();
  return user ? <AccountCard me={user} /> : null;
}

function AccountCard({ me }: { me: SessionUserDto }) {
  const headingId = useId();
  const registered = me.kind === 'registered';
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const close = () => setDialog(null);

  return (
    <Card aria-labelledby={headingId} role="region" className="flex flex-col gap-6">
      <h2 id={headingId} className="text-2xl font-extrabold text-primary">
        Cuenta
      </h2>

      <NameEditor name={me.name} />

      <p
        role="status"
        className={
          notice
            ? 'rounded-2xl border-2 border-success-strong/50 bg-success/10 p-3 font-semibold'
            : 'sr-only'
        }
      >
        {notice}
      </p>

      {registered ? (
        <Group title="Acceso">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-muted">Correo</p>
              <p className="font-extrabold break-all">{me.email}</p>
            </div>
            <Button variant="secondary" onClick={() => setDialog('email')}>
              Cambiar correo
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-muted">Contraseña</p>
              <p aria-hidden="true" className="font-extrabold tracking-widest">
                ••••••••
              </p>
            </div>
            <Button variant="secondary" onClick={() => setDialog('password')}>
              Cambiar contraseña
            </Button>
          </div>
        </Group>
      ) : (
        <Group title="Eres invitado">
          <p>
            Tu progreso vive en este navegador y solo puedes recuperarlo con tu código de
            recuperación. Crea una cuenta con tu correo para entrar desde cualquier dispositivo y no
            perderlo.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <CreateAccountButton />
            <Button variant="secondary" onClick={() => setDialog('code')}>
              Generar nuevo código
            </Button>
          </div>
        </Group>
      )}

      <Group title="Sesiones">
        <div className="flex flex-col gap-3 sm:flex-row">
          <LogoutButton />
          <Button variant="secondary" onClick={() => setDialog('logout-all')}>
            Cerrar sesión en todos los dispositivos
          </Button>
        </div>
      </Group>

      <section
        aria-labelledby={`${headingId}-danger`}
        className="flex flex-col gap-3 rounded-2xl border-2 border-error/60 p-4"
      >
        <h3 id={`${headingId}-danger`} className="text-lg font-extrabold text-error">
          Zona de peligro
        </h3>
        <p>Borrar la cuenta elimina todo tu progreso para siempre. No se puede deshacer.</p>
        <Button variant="danger" onClick={() => setDialog('delete')} className="self-start">
          Borrar cuenta
        </Button>
      </section>

      {registered && (
        <>
          <ChangeEmailDialog
            open={dialog === 'email'}
            currentEmail={me.email ?? ''}
            onClose={close}
            onChanged={(email) => {
              close();
              setNotice(`Listo. Tu correo ahora es ${email}.`);
            }}
          />
          <ChangePasswordDialog
            open={dialog === 'password'}
            onClose={close}
            onChanged={() => {
              close();
              setNotice('Contraseña cambiada. Cerramos la sesión en tus otros dispositivos.');
            }}
          />
        </>
      )}
      {!registered && <RegenerateCodeDialog open={dialog === 'code'} onClose={close} />}
      <LogoutAllDialog open={dialog === 'logout-all'} registered={registered} onClose={close} />
      <DeleteAccountDialog open={dialog === 'delete'} registered={registered} onClose={close} />
    </Card>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3 border-t-2 border-border pt-5">
      <h3 id={id} className="text-lg font-extrabold">
        {title}
      </h3>
      {children}
    </section>
  );
}
