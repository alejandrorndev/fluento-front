import { useState } from 'react';
import { useSpeechPreferences } from '@/shared/speech/preferences';
import { SLOW_RATE } from '@/shared/speech/synthesis';
import { useAutoplaySlow } from '@/shared/speech/useAutoplaySlow';
import { useSpeak } from '@/shared/speech/useSpeak';

type ListeningAudioProps = {
  /** Lo que suena. No se muestra: los botones tienen un nombre neutro para no revelarlo. */
  text: string;
};

type Mode = 'normal' | 'slow';

/**
 * Audio del ítem: suena solo y lento al aparecer (si el ajuste de reproducción automática está
 * activo) y se repite con el 🔊 grande o lento con la 🐢. Los dos
 * botones comparten el estado "sonando" con la reproducción automática; un clic mientras suena lo
 * detiene. Si el navegador bloquea la reproducción automática (p. ej. al recargar sin haber tocado
 * la página), el 🔊 sigue a mano. Se monta con `key` del ítem: suena una vez por ítem.
 */
export function ListeningAudio({ text }: ListeningAudioProps) {
  const speaker = useSpeak();
  const { speaking, speak, cancel } = speaker;
  const { preferences } = useSpeechPreferences();
  // La reproducción automática es lenta: la 🐢 queda marcada mientras suena.
  const [mode, setMode] = useState<Mode>(preferences.autoplay ? 'slow' : 'normal');
  useAutoplaySlow(text, { speaker });

  const play = (next: Mode) => {
    if (speaking && mode === next) {
      cancel();
      return;
    }
    setMode(next);
    void speak(text, next === 'slow' ? { rate: SLOW_RATE } : undefined);
  };

  const normalPlaying = speaking && mode === 'normal';
  const slowPlaying = speaking && mode === 'slow';
  const base =
    'inline-flex shrink-0 items-center justify-center rounded-full border-4 transition active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none';
  const idle = 'border-border bg-surface text-primary hover:border-primary';
  const active = 'border-primary bg-primary text-on-primary shadow-[0_4px_0_0_rgb(0_0_0/0.2)]';

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-end justify-center gap-4">
        <button
          type="button"
          aria-label="Escuchar el audio"
          aria-pressed={normalPlaying}
          title={normalPlaying ? 'Detener' : 'Escuchar el audio'}
          onClick={() => play('normal')}
          className={`${base} size-24 text-5xl sm:size-28 ${normalPlaying ? active : idle}`}
        >
          <span aria-hidden="true" className={normalPlaying ? 'motion-safe:animate-pulse' : ''}>
            🔊
          </span>
        </button>
        <button
          type="button"
          aria-label="Escuchar lento"
          aria-pressed={slowPlaying}
          title={slowPlaying ? 'Detener' : 'Escuchar lento'}
          onClick={() => play('slow')}
          className={`${base} size-14 text-2xl ${slowPlaying ? active : idle}`}
        >
          <span aria-hidden="true" className={slowPlaying ? 'motion-safe:animate-pulse' : ''}>
            🐢
          </span>
        </button>
      </div>
      <p className="text-center text-sm font-semibold text-muted">
        {speaking ? 'Sonando…' : 'Toca 🔊 para repetir o 🐢 para oírlo más lento.'}
      </p>
    </div>
  );
}
