/** Clave de `localStorage` con la fecha (ms) hasta la que el aviso para invitados queda oculto. */
export const GUEST_BANNER_DISMISSED_UNTIL_KEY = 'fluento.guestBanner.dismissedUntil';

/** "Ahora no" oculta el aviso 7 días. */
export const GUEST_BANNER_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

/** ¿Sigue descartado en `now`? Un valor ausente o inválido cuenta como no descartado. */
export function isGuestBannerDismissed(now = Date.now()): boolean {
  try {
    const until = Number(localStorage.getItem(GUEST_BANNER_DISMISSED_UNTIL_KEY));
    return Number.isFinite(until) && now < until;
  } catch {
    return false;
  }
}

/** Oculta el aviso hasta `now + 7 días`. */
export function dismissGuestBanner(now = Date.now()): void {
  try {
    localStorage.setItem(GUEST_BANNER_DISMISSED_UNTIL_KEY, String(now + GUEST_BANNER_SNOOZE_MS));
  } catch {
    // Sin almacenamiento (modo privado estricto): el aviso solo se oculta hasta recargar.
  }
}
