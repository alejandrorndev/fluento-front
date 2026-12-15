import { ButtonLink } from '@/shared/ui/ButtonLink';

/**
 * "Continuar" de una tarjeta con partida o lectura en curso (Diálogos e Historias): lleva directo a
 * ella (`?run=<id>`). Va junto a la tarjeta, porque un enlace no puede ir dentro de otro, y se coloca
 * sobre su pie (borde de 2 px y padding de la tarjeta), que le deja el hueco con `ContinueSlot`.
 * El `<li>` que los contiene debe ser `relative`.
 */
export function ContinueLink({ to, title }: { to: string; title: string }) {
  return (
    <ButtonLink
      to={to}
      aria-label={`Continuar: ${title}`}
      className="absolute right-[calc(1rem+2px)] bottom-[calc(1rem+2px)] z-10 px-4 sm:right-[calc(1.25rem+2px)] sm:bottom-[calc(1.25rem+2px)]"
    >
      Continuar <span aria-hidden="true">→</span>
    </ButtonLink>
  );
}

/** Hueco en el pie de la tarjeta para el "Continuar", que va encima. */
export function ContinueSlot() {
  return <span aria-hidden="true" className="h-11 w-36 shrink-0" />;
}
