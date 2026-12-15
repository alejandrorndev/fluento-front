import { NewAchievements } from '@/features/achievements/NewAchievements';
import { useFocusOnMount } from '@/features/study/use-focus-on-mount';
import { Button } from '@/shared/ui/Button';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import type { StoryDetailDto, StoryEndingDto } from './api';
import { EndingsFound } from './EndingsFound';
import { endingTypeInfo, pointsLabel } from './labels';
import type { ReaderEnding } from './reader-state';

/** Franja de arriba: degradado cálido en el bueno, dorado en el neutral y apagado en el malo. */
const accentByType = {
  good: 'bg-brand-warm',
  neutral: 'bg-gold-fill',
  bad: 'bg-border',
} as const;

type StoryEndingProps = {
  ending: StoryEndingDto;
  result: ReaderEnding;
  /** Detalle de la historia (con los finales descubiertos), si ya llegó. */
  story: StoryDetailDto | undefined;
  rereading: boolean;
  onReread: () => void;
};

/**
 * Pantalla del final: tipo (🌟/🙂/🌧️), "¡Final nuevo!", puntos, preguntas acertadas, finales
 * descubiertos con "???" en los que faltan, logros ganados y qué hacer ahora. Al retomar una
 * lectura ya terminada no hay resumen: solo el final y los descubiertos.
 */
export function StoryEnding({ ending, result, story, rereading, onReread }: StoryEndingProps) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const info = endingTypeInfo[ending.type];
  const { summary } = result;

  // El detalle puede llegar antes de verse este final: se agrega para no esperar al servidor.
  const known = story?.endings ?? [];
  const endings = known.some((item) => item.id === ending.id) ? known : [...known, ending];
  const total = summary?.endingsTotal ?? story?.endingsTotal ?? endings.length;

  const questionPoints = summary?.points ?? 0;

  return (
    <section
      aria-labelledby="story-ending-title"
      className="@container flex min-w-0 flex-col gap-6 motion-safe:animate-page-in"
    >
      <div
        className={`relative flex flex-col items-center gap-2 overflow-hidden rounded-3xl border-2 bg-surface p-5 pt-8 text-center shadow-sm sm:p-6 sm:pt-9 ${info.box}`}
      >
        <div
          aria-hidden="true"
          className={`absolute inset-x-0 top-0 h-2 ${accentByType[ending.type]}`}
        />
        <span
          aria-hidden="true"
          className={`text-6xl motion-safe:animate-level-up sm:text-7xl ${
            ending.type === 'bad' ? 'opacity-80 grayscale-[30%]' : ''
          }`}
        >
          {info.icon}
        </span>
        <p className={`text-sm font-extrabold tracking-wide uppercase ${info.text}`}>
          {info.label}
        </p>
        <h2
          id="story-ending-title"
          ref={headingRef}
          tabIndex={-1}
          className="text-3xl font-extrabold break-words text-primary outline-none"
        >
          {ending.titleEs}
        </h2>
        {summary?.newEnding && (
          <>
            <span className="rounded-full border-2 border-gold bg-gold-fill px-3 py-1 text-sm font-extrabold text-black shadow-[0_2px_0_0_rgb(0_0_0/0.2)] motion-safe:animate-pop">
              <span aria-hidden="true">✨ </span>¡Final nuevo!
            </span>
            {summary.bonus > 0 && (
              <p className="font-extrabold text-gold">
                +{summary.bonus} puntos de bono por descubrirlo
              </p>
            )}
          </>
        )}
        {summary && !summary.newEnding && (
          <p className="font-semibold text-muted">Ya conocías este final.</p>
        )}
        {ending.type === 'bad' && (
          <p className="font-semibold text-muted">
            <span aria-hidden="true">💡 </span>Prueba otras decisiones para descubrir otros finales.
          </p>
        )}
      </div>

      <NewAchievements achievements={result.newAchievements} headingLevel={3} />

      {summary && (
        <dl className="grid gap-3 @md:grid-cols-2">
          <div className="flex flex-col items-center gap-1 rounded-3xl border-2 border-border bg-gold-fill/15 p-4 text-center">
            <dt className="text-sm font-bold text-muted">
              <span aria-hidden="true">⭐ </span>Puntos ganados
            </dt>
            <dd className="text-4xl font-extrabold">{questionPoints + summary.bonus}</dd>
            <dd className="text-sm font-semibold text-muted">
              {pointsLabel(questionPoints)} de las preguntas
              {summary.bonus > 0 && (
                <>
                  {' '}
                  ·{' '}
                  <span className="font-extrabold text-gold">+{summary.bonus} por final nuevo</span>
                </>
              )}
            </dd>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-3xl border-2 border-border bg-success/10 p-4 text-center">
            <dt className="text-sm font-bold text-muted">
              <span aria-hidden="true">✅ </span>Preguntas acertadas
            </dt>
            <dd className="text-4xl font-extrabold">
              <span aria-hidden="true">
                {summary.correctAnswers}
                <span className="text-2xl text-muted">/{summary.questions}</span>
              </span>
              <span className="sr-only">
                {summary.correctAnswers} de {summary.questions}
              </span>
            </dd>
          </div>
        </dl>
      )}

      <div className="rounded-3xl border-2 border-border bg-surface p-4 sm:p-5">
        <EndingsFound endings={endings} total={total} currentId={ending.id} />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <ButtonLink to="/stories" variant="secondary">
          Más historias
        </ButtonLink>
        <Button onClick={onReread} disabled={rereading} className="text-lg">
          {rereading ? 'Preparando…' : 'Leer otra vez para descubrir otro final'}
        </Button>
      </div>
    </section>
  );
}
