import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ErrorState } from '@/shared/ui/ErrorState';
import type { GuestCreatedDto } from './api-types';
import { AuthScreen } from './AuthScreen';
import { useSession } from './queries';
import { initialAuthStep } from './recover-step';
import { RecoverScreen } from './RecoverScreen';
import { RecoveryCodeScreen } from './RecoveryCodeScreen';
import { WAKE_SLOW_AFTER_MS } from './server-wake';
import { ServerWakingScreen } from './ServerWakingScreen';
import { startSession } from './session';
import { WelcomeScreen } from './WelcomeScreen';

/**
 * Puerta de la app: con sesión muestra `children` (el armazón); sin sesión, la Bienvenida a
 * pantalla completa ("Tengo un código" es un paso interno, sin ruta; se abre directo con
 * `RECOVER_WITH_CODE_STATE` en el estado de la navegación). Tras crear un invitado
 * muestra su código y luego lleva al panel, donde sigue la elección de nivel.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const session = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  // Se puede llegar directo a "Tengo un código" (p. ej. desde `/recuperar-contrasena`).
  const [step, setStep] = useState(() => initialAuthStep(location.state));
  const [created, setCreated] = useState<GuestCreatedDto | null>(null);

  // Al perder la sesión se vuelve siempre al primer paso de la Bienvenida. Al terminar de cargar
  // (`loading` → `anonymous`) se respeta el paso pedido al llegar.
  const [lastStatus, setLastStatus] = useState(session.status);
  if (session.status !== lastStatus) {
    setLastStatus(session.status);
    if (session.status === 'anonymous' && lastStatus === 'authenticated') setStep('welcome');
  }

  if (created) {
    return (
      <RecoveryCodeScreen
        name={created.user.name}
        code={created.recoveryCode}
        onDone={() => {
          setCreated(null);
          void navigate('/');
        }}
      />
    );
  }

  switch (session.status) {
    case 'authenticated':
      return children;
    case 'loading':
      return <GateLoading retrying={session.failureCount > 0} />;
    case 'error':
      return (
        <AuthScreen focusTitle title="No pudimos conectar con Fluento.">
          <ErrorState
            message={session.error?.message ?? 'Revisa tu conexión e inténtalo de nuevo.'}
            onRetry={() => void session.refetch()}
          />
        </AuthScreen>
      );
    case 'anonymous':
      return step === 'recover' ? (
        <RecoverScreen onBack={() => setStep('welcome')} />
      ) : (
        <WelcomeScreen
          onHaveCode={() => setStep('recover')}
          onGuestCreated={(result) => {
            // Primero el código: la sesión ya existe, pero el armazón espera a "Listo".
            setCreated(result);
            startSession(queryClient, result.user);
          }}
        />
      );
  }
}

/**
 * Carga de la sesión. Si `GET /me` tarda más de `WAKE_SLOW_AFTER_MS`, o ya falló y se está
 * reintentando, el servidor seguramente está despertando: se explica en vez de solo esperar.
 */
function GateLoading({ retrying }: { retrying: boolean }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), WAKE_SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  if (slow || retrying) return <ServerWakingScreen retrying={retrying} />;
  return (
    <div role="status" className="flex min-h-svh items-center justify-center bg-background">
      <img
        src="/favicon.svg"
        alt=""
        width={64}
        height={64}
        className="size-16 motion-safe:animate-pulse"
      />
      <span className="sr-only">Cargando…</span>
    </div>
  );
}
