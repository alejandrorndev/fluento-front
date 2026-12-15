import { AuthScreen } from './AuthScreen';

/** Puntos con los colores del ícono: primario, fucsia y dorado. */
const DOTS = [
  { color: 'bg-primary', delay: '0ms' },
  { color: 'bg-accent', delay: '200ms' },
  { color: 'bg-gold-fill', delay: '400ms' },
] as const;

type ServerWakingScreenProps = {
  /** Ya falló algún intento y se está reintentando. */
  retrying: boolean;
};

/**
 * "Despertando el servidor…": el back gratuito se duerme tras un rato sin uso y la primera visita
 * tarda en arrancarlo. Se muestra mientras `GET /me` tarda o se reintenta. Con
 * `prefers-reduced-motion` los puntos quedan quietos.
 */
export function ServerWakingScreen({ retrying }: ServerWakingScreenProps) {
  return (
    <AuthScreen
      focusTitle
      title="Despertando el servidor…"
      subtitle="La primera visita del día tarda hasta un minuto. ¡Ya casi!"
    >
      <div role="status" aria-live="polite" className="flex flex-col items-center gap-4 py-2">
        <div aria-hidden="true" className="flex items-center gap-3">
          {DOTS.map(({ color, delay }) => (
            <span
              key={color}
              className={`size-3.5 rounded-full ${color} motion-safe:animate-breathe`}
              style={{ animationDelay: delay }}
            />
          ))}
        </div>
        <p className="text-sm font-semibold text-muted">
          {retrying ? 'Sigue arrancando; lo intentamos de nuevo…' : 'Conectando con Fluento…'}
        </p>
      </div>
    </AuthScreen>
  );
}
