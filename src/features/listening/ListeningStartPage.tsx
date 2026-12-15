import { AnswerErrorAlert } from '@/features/study/parts';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { ListeningErrorCode } from './api';
import { useStartListeningSession } from './queries';
import { VoiceGate } from './VoiceGate';

/** `/listening`: cómo funciona Escuchar y "Empezar". Sin voz en inglés, explica qué hacer. */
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
          <Button onClick={begin} disabled={start.isPending} className="w-full text-lg sm:w-auto">
            {start.isPending ? 'Preparando…' : 'Empezar'}
          </Button>
        </>
      )}
    </Card>
  );
}
