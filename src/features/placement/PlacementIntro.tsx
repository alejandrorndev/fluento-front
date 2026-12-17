import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useSpeak } from '@/shared/speech/useSpeak';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import { cooldownUntil, placementErrorMessage, type PlacementStatusDto } from './api';
import { SELF_ASSESSMENT } from './descriptors';
import { cooldownDate, formatRetryDate, placementAttemptPath } from './placement-state';
import { useStartPlacement } from './queries';

/**
 * Antes de empezar: qué es el examen, autoevaluación "Puedo…" opcional y si se puede escuchar.
 * Sin voz en inglés (o con "No puedo escuchar") se empieza con `listening: false` y el back cambia
 * las preguntas de escucha por otras de lectura.
 */
export function PlacementIntro({ status }: { status: PlacementStatusDto }) {
  const navigate = useNavigate();
  const speech = useSpeak();
  const start = useStartPlacement();
  const [cannotListen, setCannotListen] = useState(false);
  const [selfAssessment, setSelfAssessment] = useState<string[]>([]);

  const voiceMissing = speech.status === 'unsupported' || speech.status === 'no-voice';
  const listening = speech.available && !cannotListen;
  const retryAt = cooldownDate(cooldownUntil(start.error) ?? status.canStartAt);

  const toggle = (id: string) =>
    setSelfAssessment((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );

  const onStart = () => {
    start.mutate(
      { listening, ...(selfAssessment.length > 0 ? { selfAssessment } : {}) },
      { onSuccess: (attempt) => void navigate(placementAttemptPath(attempt.id)) },
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-4">
        <h1 className="text-3xl font-extrabold">Examen de nivel de inglés</h1>
        <p className="text-lg font-semibold">
          Descubre tu nivel de inglés (A1 a B2) en unos 10 minutos.
        </p>
        <ul className="flex list-disc flex-col gap-2 pl-6">
          <li>Tiene 2 etapas: la primera te ubica y la segunda afina el resultado.</li>
          <li>No hay tiempo límite y no da puntos.</li>
          <li>
            Si no sabes una respuesta, pulsa «No lo sé»: está bien. Adivinar te pondría en un nivel
            que te costaría.
          </li>
          <li>No te diremos si acertaste hasta el final.</li>
        </ul>
        {status.lastResult && (
          <div className="flex flex-col gap-2 rounded-2xl bg-primary/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-semibold">
              Tu último resultado: nivel de inglés {status.lastResult.result.label}
              {status.lastResult.applied === null ? ' (aún no decidiste si aplicarlo).' : '.'}
            </p>
            <ButtonLink
              to={placementAttemptPath(status.lastResult.attemptId)}
              variant="secondary"
              className="self-start sm:self-auto"
            >
              {status.lastResult.applied === null ? 'Ver y decidir' : 'Ver el resultado'}
            </ButtonLink>
          </div>
        )}
      </Card>

      {status.openAttemptId ? (
        <Card className="flex flex-col gap-3">
          <p className="text-lg font-bold">Tienes un examen a medias.</p>
          <p className="text-muted">Tus respuestas están guardadas: sigue donde lo dejaste.</p>
          <ButtonLink to={placementAttemptPath(status.openAttemptId)} className="self-start">
            Continuar el examen
          </ButtonLink>
        </Card>
      ) : retryAt ? (
        <Card role="status" className="flex flex-col gap-2">
          <p className="text-lg font-bold">Podrás repetirlo el {formatRetryDate(retryAt)}.</p>
          <p className="text-muted">
            Entre un examen y otro hay que esperar 7 días, para que el resultado sea fiable.
          </p>
        </Card>
      ) : (
        <>
          <Card className="flex flex-col gap-3">
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-1 text-lg font-bold">
                Antes de empezar, ¿qué puedes hacer en inglés? (opcional)
              </legend>
              <p className="text-sm text-muted">
                Marca lo que te describa. Solo lo guardamos: no cambia las preguntas.
              </p>
              {SELF_ASSESSMENT.map((option) => (
                <label key={option.id} className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selfAssessment.includes(option.id)}
                    onChange={() => toggle(option.id)}
                    className="mt-1 size-5 shrink-0 accent-primary"
                  />
                  <span>{option.text}</span>
                </label>
              ))}
            </fieldset>
          </Card>

          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">Comprensión auditiva</h2>
            {speech.status === 'loading' ? (
              <p role="status" className="text-muted">
                Comprobando la voz en inglés de tu navegador…
              </p>
            ) : voiceMissing ? (
              <p role="status" className="font-semibold">
                Tu navegador no tiene voz en inglés: el examen no incluirá comprensión auditiva.
              </p>
            ) : (
              <>
                <p>
                  Algunas preguntas se escuchan con la voz del navegador (puedes oírlas 2 veces).
                </p>
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={cannotListen}
                    onChange={(event) => setCannotListen(event.target.checked)}
                    className="mt-1 size-5 shrink-0 accent-primary"
                  />
                  <span>No puedo escuchar ahora (las cambiaremos por preguntas de lectura)</span>
                </label>
              </>
            )}
          </Card>

          {start.error && !retryAt && (
            <p role="alert" className="rounded-2xl bg-error/10 px-4 py-3 font-semibold text-error">
              {placementErrorMessage(start.error)}
            </p>
          )}
          <Button
            onClick={onStart}
            disabled={start.isPending || speech.status === 'loading'}
            className="self-stretch sm:self-start"
          >
            {start.isPending ? 'Preparando…' : 'Empezar el examen'}
          </Button>
        </>
      )}
    </div>
  );
}
