import type { MouseEvent } from 'react';
import { SLOW_RATE } from './synthesis';
import { useSpeak } from './useSpeak';

type SpeakButtonSize = 'sm' | 'md' | 'lg';

type SpeakButtonProps = {
  /** Texto en inglés que se dice. */
  text: string;
  /**
   * Nombre accesible. Por defecto "Escuchar: <text>" (o "Escuchar lento: <text>"). Pasa uno
   * neutro cuando el texto no debe revelarse (p. ej. en Escuchar).
   */
  label?: string;
  /** 🐢: a velocidad lenta (0.75), sin importar la preferencia. */
  slow?: boolean;
  /** `sm`: en línea con el texto; `md`: por defecto; `lg`: protagonista (ítem de Escuchar). */
  size?: SpeakButtonSize;
  className?: string;
};

const sizeClasses: Record<SpeakButtonSize, string> = {
  sm: 'size-9 text-base',
  md: 'size-11 text-lg',
  lg: 'size-16 text-3xl',
};

/**
 * Botón 🔊 que dice un texto en inglés. No se pinta si el navegador no tiene síntesis de voz o
 * no tiene ninguna voz en inglés. Mientras suena queda marcado (`aria-pressed`) y otro clic lo
 * detiene. El clic no se propaga: puede ir junto a una opción clicable sin elegirla (pero nunca
 * dentro de otro `<button>`).
 */
export function SpeakButton({
  text,
  label,
  slow = false,
  size = 'md',
  className = '',
}: SpeakButtonProps) {
  const { available, speaking, speak, cancel } = useSpeak();
  if (!available) return null;

  const name = label ?? `${slow ? 'Escuchar lento' : 'Escuchar'}: ${text}`;

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (speaking) cancel();
    else void speak(text, slow ? { rate: SLOW_RATE } : undefined);
  }

  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={speaking}
      title={speaking ? 'Detener' : name}
      onClick={handleClick}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 transition active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        speaking
          ? 'border-primary bg-primary text-on-primary shadow-[0_3px_0_0_rgb(0_0_0/0.2)]'
          : 'border-border bg-surface text-primary hover:border-primary'
      } ${sizeClasses[size]} ${className}`}
    >
      {slow ? (
        <span aria-hidden="true" className={speaking ? 'motion-safe:animate-pulse' : undefined}>
          🐢
        </span>
      ) : (
        <SpeakerIcon speaking={speaking} />
      )}
    </button>
  );
}

/** Altavoz con ondas en `currentColor` (el emoji 🔊 sale gris y apagado en Windows). */
function SpeakerIcon({ speaking }: { speaking: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="size-[1.1em]"
    >
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
      <path
        d="M15.5 9a4 4 0 0 1 0 6"
        className={speaking ? 'motion-safe:animate-pulse' : undefined}
      />
      <path
        d="M18.5 6.5a7.5 7.5 0 0 1 0 11"
        className={speaking ? 'motion-safe:animate-pulse' : undefined}
      />
    </svg>
  );
}
