import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';

type UnsupportedNoticeProps = {
  /** Salta lo que queda de la sesión y lleva al resumen; sin él solo se explica. */
  onSkipSession?: () => void;
  skipping?: boolean;
};

/**
 * El navegador no reconoce voz: se explica, los ítems se pueden seguir escuchando con 🔊 y se
 * ofrece saltar la sesión entera o ir a Escuchar, que no necesita micrófono.
 */
export function UnsupportedNotice({ onSkipSession, skipping = false }: UnsupportedNoticeProps) {
  return (
    <section
      aria-labelledby="unsupported-title"
      className="flex flex-col gap-3 rounded-2xl border-2 border-streak/60 bg-streak/10 p-4"
    >
      <h2 id="unsupported-title" className="text-lg font-extrabold">
        <span aria-hidden="true">🎤 </span>Tu navegador no reconoce voz
      </h2>
      <p>
        Para decir las palabras en voz alta usa Chrome o Edge. Mientras tanto puedes escuchar cómo
        se pronuncia cada una con <span aria-hidden="true">🔊</span>
        <span className="sr-only">el botón Escuchar</span>.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {onSkipSession && (
          <Button
            variant="secondary"
            onClick={onSkipSession}
            disabled={skipping}
            className="w-full sm:w-auto"
          >
            {skipping ? 'Saltando…' : 'Saltar la sesión'}
          </Button>
        )}
        <ButtonLink to="/listening" className="w-full sm:w-auto">
          Practicar en Escuchar
        </ButtonLink>
      </div>
    </section>
  );
}

/** El permiso del micrófono está negado: cómo volver a darlo. */
export function MicPermissionHelp() {
  return (
    <section
      aria-labelledby="mic-permission-title"
      className="flex flex-col gap-2 rounded-2xl border-2 border-error/50 bg-error/10 p-4"
    >
      <h2 id="mic-permission-title" className="text-lg font-extrabold">
        <span aria-hidden="true">🔒 </span>Activa el micrófono
      </h2>
      <ol className="flex list-decimal flex-col gap-1 pl-5">
        <li>Toca el candado (o el ícono de ajustes) junto a la dirección de la página.</li>
        <li>
          En <strong>Micrófono</strong>, elige <strong>Permitir</strong>.
        </li>
        <li>Recarga la página y vuelve a pulsar «Dilo».</li>
      </ol>
      <p className="text-sm text-muted">
        Si no puedes hablar ahora, usa «Saltar (no puedo hablar ahora)».
      </p>
    </section>
  );
}
