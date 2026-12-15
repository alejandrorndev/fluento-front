import { earnedLabel } from '@/features/dialogues/labels';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import type { PronunciationAttemptResultDto } from './api';
import { qualityInfo } from './labels';

/**
 * Resultado de un intento: calidad con semáforo, los puntos que ganó (ya sumados, corte 5.1), las
 * palabras del objetivo en verde (emparejadas) o rojo (no), y lo que entendió el navegador. El color nunca va solo: cada palabra lleva su estado
 * como texto para lectores de pantalla y las no emparejadas van además subrayadas.
 */
export function AttemptResult({ result }: { result: PronunciationAttemptResultDto }) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const info = qualityInfo[result.quality];
  const matched = result.words.filter((word) => word.matched).length;

  return (
    <section
      aria-labelledby="attempt-result-title"
      className={`flex flex-col gap-3 rounded-2xl border-2 p-4 ${info.box}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id="attempt-result-title"
          ref={headingRef}
          tabIndex={-1}
          className={`text-xl font-extrabold outline-none ${info.text}`}
        >
          <span aria-hidden="true">{info.icon} </span>
          {info.title}
        </h3>
        {result.pointsAwarded > 0 && (
          <span className="rounded-full bg-success-strong px-3 py-1 font-extrabold text-on-primary shadow-[0_3px_0_0_rgb(0_0_0/0.2)] motion-safe:animate-float-up">
            {earnedLabel(result.pointsAwarded)}
          </span>
        )}
      </div>
      <p className="text-sm font-semibold text-muted">
        Reconocí {matched} de {result.words.length}{' '}
        {result.words.length === 1 ? 'palabra' : 'palabras'}.
      </p>
      <p lang="en" className="flex flex-wrap gap-x-2 gap-y-1 text-2xl font-bold">
        {result.words.map((word, index) => (
          <span
            key={index}
            data-matched={word.matched}
            className={
              word.matched
                ? 'rounded-lg bg-success/15 px-1.5 text-success-strong'
                : 'rounded-lg bg-error/10 px-1.5 text-error underline decoration-wavy decoration-2 underline-offset-4'
            }
          >
            {word.word}
            <span lang="es" className="sr-only">
              {word.matched ? ' (bien)' : ' (no la reconocí)'}
            </span>
          </span>
        ))}
      </p>
      <p className="break-words">
        <span className="font-bold">Lo que entendí: </span>
        {result.transcript ? (
          <q lang="en" className="italic">
            {result.transcript}
          </q>
        ) : (
          <span className="text-muted">nada</span>
        )}
      </p>
    </section>
  );
}
