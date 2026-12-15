import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import {
  isRecognitionSupported,
  recognitionErrorMessages,
  type RecognitionResult,
  type RecognitionState,
  type SpeechLang,
} from './recognition';
import { useSpeechRecognition } from './useSpeechRecognition';

/** localStorage: el aviso de privacidad ya se vio. */
export const PRIVACY_NOTICE_KEY = 'fluento.speech.privacyNotice';
export const PRIVACY_NOTICE_TEXT =
  'Chrome y Edge envían el audio a sus servidores para reconocerlo. Fluento no lo guarda.';

function privacyNoticeSeen(): boolean {
  try {
    return window.localStorage.getItem(PRIVACY_NOTICE_KEY) === 'seen';
  } catch {
    return false;
  }
}

function markPrivacyNoticeSeen() {
  try {
    window.localStorage.setItem(PRIVACY_NOTICE_KEY, 'seen');
  } catch {
    // Sin localStorage el aviso volverá a salir; no es grave.
  }
}

export type MicButtonProps = {
  onResult: (result: RecognitionResult) => void;
  /** Texto en reposo; por defecto "Hablar". */
  label?: string;
  disabled?: boolean;
  /** Sin soporte: `true` no pinta nada; `false` (por defecto) muestra el aviso. */
  hideWhenUnsupported?: boolean;
  onStateChange?: (state: RecognitionState) => void;
  size?: 'lg' | 'md';
  lang?: SpeechLang;
  className?: string;
};

/**
 * 🎤 grande para decir una frase en inglés. Muestra "Escuchando…" con un pulso (solo si el sistema
 * no pide menos movimiento), permite detener, y explica cada error en español. La primera vez
 * avisa de que el navegador envía el audio a sus servidores.
 */
export function MicButton({
  onResult,
  label = 'Hablar',
  disabled = false,
  hideWhenUnsupported = false,
  onStateChange,
  size = 'lg',
  lang,
  className = '',
}: MicButtonProps) {
  const [supported] = useState(isRecognitionSupported);
  if (!supported) {
    if (hideWhenUnsupported) return null;
    return (
      <p
        role="note"
        className={`flex items-start gap-2 rounded-2xl border-2 border-dashed border-border bg-surface px-4 py-3 text-muted ${className}`}
      >
        <span aria-hidden="true">🎤</span>
        {recognitionErrorMessages.unsupported}
      </p>
    );
  }
  return (
    <SupportedMicButton
      onResult={onResult}
      label={label}
      disabled={disabled}
      onStateChange={onStateChange}
      size={size}
      lang={lang}
      className={className}
    />
  );
}

function SupportedMicButton({
  onResult,
  label,
  disabled,
  onStateChange,
  size,
  lang,
  className,
}: Required<Pick<MicButtonProps, 'onResult' | 'label' | 'disabled' | 'size'>> &
  Pick<MicButtonProps, 'onStateChange' | 'lang' | 'className'>) {
  const { state, start, stop } = useSpeechRecognition({ lang });
  const [showNotice, setShowNotice] = useState(false);
  const noticeButtonRef = useRef<HTMLButtonElement>(null);

  // Avisa a quien lo usa de cada cambio y del resultado (una vez por resultado).
  const callbacks = useRef({ onResult, onStateChange });
  useEffect(() => {
    callbacks.current = { onResult, onStateChange };
  });
  useEffect(() => {
    callbacks.current.onStateChange?.(state);
    if (state.status === 'result') callbacks.current.onResult(state.result);
  }, [state]);

  useEffect(() => {
    if (showNotice) noticeButtonRef.current?.focus();
  }, [showNotice]);

  const listening = state.status === 'listening';
  const processing = state.status === 'processing';

  const onClick = () => {
    if (listening) return stop();
    if (!privacyNoticeSeen()) return setShowNotice(true);
    start();
  };

  const acceptNotice = () => {
    markPrivacyNoticeSeen();
    setShowNotice(false);
    start();
  };

  const interim = listening || processing ? state.interim : '';
  const sizeClasses = size === 'lg' ? 'size-20 text-4xl' : 'size-14 text-2xl';

  return (
    <div className={`flex flex-col items-center gap-3 ${className}`}>
      <button
        type="button"
        aria-pressed={listening}
        disabled={disabled || processing || showNotice}
        onClick={onClick}
        className="group flex flex-col items-center gap-2 rounded-3xl p-1 font-extrabold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span
          className={`relative grid place-items-center rounded-full shadow-[0_4px_0_0_rgb(0_0_0/0.2)] transition group-active:translate-y-0.5 motion-reduce:transition-none ${sizeClasses} ${
            listening
              ? 'bg-error text-on-primary'
              : 'bg-primary text-on-primary group-hover:brightness-110'
          }`}
        >
          {listening && (
            <span
              aria-hidden="true"
              data-testid="mic-pulse"
              className="absolute inset-0 rounded-full bg-error/40 motion-safe:animate-ping"
            />
          )}
          {listening ? (
            <span
              aria-hidden="true"
              className={`relative rounded-md bg-on-primary ${size === 'lg' ? 'size-7' : 'size-5'}`}
            />
          ) : (
            <span aria-hidden="true" className="relative">
              🎤
            </span>
          )}
        </span>
        <span className={listening ? 'text-error' : 'text-primary'}>
          {listening ? 'Detener' : processing ? 'Procesando…' : label}
        </span>
      </button>

      <div role="status" aria-live="polite" className="min-h-0 text-center">
        {listening && (
          <p className="flex items-center justify-center gap-2 font-extrabold text-error">
            <span
              aria-hidden="true"
              className="size-2.5 rounded-full bg-error motion-safe:animate-pulse"
            />
            Escuchando…
          </p>
        )}
        {interim && (
          <p lang="en" className="max-w-prose break-words text-muted italic">
            {interim}
          </p>
        )}
      </div>

      {state.status === 'error' && !showNotice && (
        <p
          role="alert"
          className="max-w-prose rounded-2xl border-2 border-error/40 bg-error/10 px-4 py-2 text-center break-words"
        >
          {recognitionErrorMessages[state.error]}
        </p>
      )}

      {showNotice && (
        <div
          role="group"
          aria-labelledby="mic-privacy-title"
          className="flex max-w-prose flex-col gap-3 rounded-2xl border-2 border-primary/30 bg-primary/5 p-4"
        >
          <p id="mic-privacy-title" className="font-extrabold">
            <span aria-hidden="true">🔒 </span>Antes de hablar
          </p>
          <p>{PRIVACY_NOTICE_TEXT}</p>
          <div className="flex flex-wrap gap-2">
            <Button ref={noticeButtonRef} onClick={acceptNotice}>
              Entendido
            </Button>
            <Button variant="secondary" onClick={() => setShowNotice(false)}>
              Ahora no
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
