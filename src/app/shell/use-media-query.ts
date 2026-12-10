import { useCallback, useSyncExternalStore } from 'react';

/** Puntos de quiebre de Tailwind que usa la navegación. */
export const SM_QUERY = '(min-width: 640px)';
export const LG_QUERY = '(min-width: 1024px)';

/**
 * `true` mientras la media query se cumpla. Se lee de forma síncrona en el primer render,
 * así que no hay parpadeo. La navegación lo usa solo para montar una vez los controles con
 * estado propio (racha y tema); el diseño en sí es solo CSS.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}
