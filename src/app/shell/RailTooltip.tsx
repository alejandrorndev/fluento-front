import type { ReactNode } from 'react';

/**
 * Etiqueta flotante de la barra de íconos (640–1023 px): aparece a la derecha al pasar el mouse
 * o con el foco del teclado. Es solo visual (`aria-hidden`): el enlace ya lleva el nombre
 * completo como texto accesible. Debe ir dentro de un elemento con la clase `group`.
 */
export function RailTooltip({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none invisible absolute top-1/2 left-full z-10 ml-3 hidden -translate-y-1/2 rounded-lg bg-foreground px-2.5 py-1 text-sm font-bold whitespace-nowrap text-background opacity-0 shadow-lg group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100 motion-safe:transition-opacity sm:block lg:hidden"
    >
      {children}
    </span>
  );
}
