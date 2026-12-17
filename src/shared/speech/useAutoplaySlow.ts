import { useEffect } from 'react';
import { useSpeechPreferences } from './preferences';
import { SLOW_RATE } from './synthesis';
import { useSpeak } from './useSpeak';

/** Lo mínimo de `useSpeak` que necesita la reproducción automática. */
export type AutoplaySpeaker = Pick<ReturnType<typeof useSpeak>, 'status' | 'speak' | 'cancel'>;

type AutoplayOptions = {
  /** Para que el estado "sonando" lo compartan los botones del componente (p. ej. Escuchar). */
  speaker?: AutoplaySpeaker;
  /** Condición propia de la pantalla (p. ej. solo la última línea del diálogo). Por defecto true. */
  enabled?: boolean;
};

/**
 * Dice `text` una vez, a velocidad lenta, al aparecer (al montar o al cambiar el texto). No se
 * repite en otros renders; al cambiar de texto o desmontar corta lo que estuviera diciendo.
 * Respeta el ajuste "Reproducir audio automáticamente" (`autoplay` de las preferencias de voz).
 * Sin síntesis, sin voces o si el navegador bloquea el audio sin un toque previo, no hace nada:
 * `speak` nunca lanza y el 🔊 sigue a mano.
 */
export function useAutoplaySlow(
  text: string | null | undefined,
  { speaker, enabled = true }: AutoplayOptions = {},
): void {
  const own = useSpeak();
  const { status, speak, cancel } = speaker ?? own;
  const { preferences } = useSpeechPreferences();
  const active = enabled && preferences.autoplay && status === 'ready' && !!text?.trim();

  useEffect(() => {
    if (!active || !text) return;
    void speak(text, { rate: SLOW_RATE });
    return cancel;
  }, [active, text, speak, cancel]);
}
