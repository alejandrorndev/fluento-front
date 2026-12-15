import { AnswerErrorAlert } from '@/features/study/parts';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { ListeningErrorCode } from './api';
import { useActiveListeningSessionId, useStartListeningSession } from './queries';
import { VoiceGate } from './VoiceGate';

/**
 * `/listening`: cómo funciona Escuchar y "Empezar". Con una sesión a medias, "Continuar" (y
 * "Empezar otra", que la abandona). Sin voz en inglés, explica qué hacer.
 */
export function ListeningStartPage() {
  return (
    <section className="mx-auto flex w-full max-w-180 flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold text-primary">Escuchar</h1>
        <p className="text-muted">
          Entrena el oído con las palabras que ya estudiaste: escúchalas y reconócelas sin verlas.
        </p>
      </header>
      <VoiceGate>
        <StartCard />
      </VoiceGate>
    </section>
  );
}

function StartCard() {
  const start = useStartListeningSession();
  const activeSessionId = useActiveListeningSessionId();
  const begin = () => start.mutate();
  const notEnoughWords = start.error?.code === ListeningErrorCode.NotEnoughWords;

  return (
    <Card className="flex flex-col items-center gap-4 text-center">
      <span aria-hidden="true" className="text-6xl motion-safe:animate-pop">
        🎧
      </span>
      <p className="text-xl font-bold">10 audios: ¿qué oíste?</p>
      <ul className="flex flex-col gap-2 text-left text-muted">
        <li>
          <span aria-hidden="true">🔊 </span>
          <strong className="text-foreground">Elegir:</strong> escucha y elige la palabra entre 4
          (+5 puntos).
        </li>
        <li>
          <span aria-hidden="true">✍️ </span>
          <strong className="text-foreground">Dictado:</strong> escribe lo que oíste (+8 puntos).
        </li>
        <li>
          <span aria-hidden="true">🎯 </span>
          <strong className="text-foreground">Sesión perfecta:</strong> +10 puntos de bono.
        </li>
      </ul>
      <p className="text-sm text-muted">
        Puedes repetir el audio con 🔊 y oírlo más lento con 🐢. Usa auriculares si estás en un
        lugar con ruido.
      </p>
      {notEnoughWords ? (
        <div role="alert" className="flex flex-col items-center gap-3">
          <p className="font-semibold text-error">
            Aún no hay palabras para escuchar. Estudia algunas primero.
          </p>
          <ButtonLink to="/study">Ir a estudiar</ButtonLink>
        </div>
      ) : (
        <>
          {start.error && <AnswerErrorAlert error={start.error} onRetry={begin} />}
          {activeSessionId ? (
            <>
              <p className="font-bold text-primary">
                <span aria-hidden="true">⏸️ </span>Tienes una sesión a medias: lo que ganaste ya es
                tuyo.
              </p>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row-reverse">
                <ButtonLink to={`/listening/${activeSessionId}`} className="text-lg">
                  Continuar <span aria-hidden="true">→</span>
                </ButtonLink>
                <Button variant="secondary" onClick={begin} disabled={start.isPending}>
                  {start.isPending ? 'Preparando…' : 'Empezar otra'}
                </Button>
              </div>
            </>
          ) : (
            <Button onClick={begin} disabled={start.isPending} className="w-full text-lg sm:w-auto">
              {start.isPending ? 'Preparando…' : 'Empezar'}
            </Button>
          )}
        </>
      )}
    </Card>
  );
}
