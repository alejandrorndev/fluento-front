import { useState } from 'react';
import { useSpeak } from '@/shared/speech/useSpeak';
import { Button } from '@/shared/ui/Button';
import { MAX_PLAYS } from './placement-state';

type ListenButtonProps = {
  /** Texto que se lee con la voz del navegador. Nunca se muestra. */
  audioText: string;
};

/**
 * "▶ Escuchar" de los ítems de comprensión auditiva: como mucho `MAX_PLAYS` veces. El componente
 * se monta de nuevo en cada ítem (clave del padre), así que el contador empieza en cero. Una
 * reproducción que falla (no llegó a sonar) no gasta una de las escuchas.
 */
export function ListenButton({ audioText }: ListenButtonProps) {
  const { available, speaking, speak } = useSpeak();
  const [plays, setPlays] = useState(0);
  const [failed, setFailed] = useState(false);
  const left = MAX_PLAYS - plays;

  if (!available) {
    return (
      <p role="status" className="rounded-2xl bg-error/10 px-4 py-3 font-semibold text-error">
        Tu navegador no puede reproducir el audio. Si no lo escuchas, pulsa «No lo sé».
      </p>
    );
  }

  const onListen = () => {
    if (left <= 0 || speaking) return;
    setPlays((count) => count + 1);
    setFailed(false);
    void speak(audioText).then((outcome) => {
      if (outcome !== 'error') return;
      setPlays((count) => Math.max(0, count - 1));
      setFailed(true);
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" onClick={onListen} disabled={left <= 0 || speaking}>
        <span aria-hidden="true">{speaking ? '🔊' : '▶'}</span>
        {speaking ? 'Reproduciendo…' : plays === 0 ? 'Escuchar' : 'Escuchar otra vez'}
      </Button>
      <p className="text-sm font-semibold text-muted" aria-live="polite">
        {failed && 'No se pudo reproducir el audio. '}
        {left > 0
          ? `Puedes escucharlo ${left === 1 ? '1 vez más' : `${left} veces`}.`
          : 'Ya no quedan reproducciones.'}
      </p>
    </div>
  );
}
