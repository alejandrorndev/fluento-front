import { useId, useState } from 'react';
import { CreateAccountButton } from '@/features/account/CreateAccountButton';
import { useSession } from '@/features/auth/queries';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { dismissGuestBanner, isGuestBannerDismissed } from './guest-banner-storage';

type GuestBannerProps = {
  /** Reloj inyectable para las pruebas. */
  now?: () => number;
};

/**
 * Aviso del panel solo para invitados: "Guarda tu progreso, {name}: crea tu cuenta…", con
 * "Crear cuenta" y "Ahora no" (lo oculta 7 días en este navegador). Los registrados no lo ven.
 *
 * Usa `useSession` (no `useMe`) para no lanzar mientras `/me` carga o fuera del `AuthGate`.
 */
export function GuestBanner({ now = Date.now }: GuestBannerProps) {
  const { user } = useSession();
  const [dismissed, setDismissed] = useState(() => isGuestBannerDismissed(now()));
  const titleId = useId();

  if (user?.kind !== 'guest' || dismissed) return null;

  const dismiss = () => {
    dismissGuestBanner(now());
    setDismissed(true);
  };

  return (
    <Card className="@container relative overflow-hidden border-accent/40 pt-7 sm:pt-8">
      <section aria-labelledby={titleId} className="flex flex-col gap-4">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-2 bg-brand-warm" />
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="text-3xl leading-none">
            💾
          </span>
          <p className="min-w-0 text-lg font-semibold break-words">
            <strong id={titleId} className="font-extrabold">
              Guarda tu progreso, {user.name}:
            </strong>{' '}
            crea tu cuenta para no perderlo si cambias de navegador.
          </p>
        </div>
        <div className="flex flex-col gap-3 @md:flex-row @md:justify-end">
          <Button variant="secondary" onClick={dismiss} className="w-full @md:w-auto">
            Ahora no
          </Button>
          <CreateAccountButton className="w-full @md:w-auto" />
        </div>
      </section>
    </Card>
  );
}
