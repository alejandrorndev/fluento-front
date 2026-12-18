import { useId, useState, type ComponentType, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  ChatIcon,
  GrammarIcon,
  HeadphonesIcon,
  HeartIcon,
  MicIcon,
  StoryBookIcon,
  type IconProps,
} from '@/app/shell/icons';
import type { DashboardDialoguesDto } from '@/features/dialogues/api';
import type { DashboardGrammarDto } from '@/features/grammar/api';
import type { DashboardListeningDto } from '@/features/listening/api';
import type { DashboardPronunciationDto } from '@/features/pronunciation/api';
import type { DashboardStoriesDto } from '@/features/stories/api';
import { useSurvivalStatus } from '@/features/survival/queries';
import { cellClasses, focusRing } from './cell';

type PracticeStripProps = {
  dialogues: DashboardDialoguesDto;
  stories: DashboardStoriesDto;
  listening: DashboardListeningDto | null;
  pronunciation: DashboardPronunciationDto | null;
  grammar: DashboardGrammarDto;
  /**
   * En la columna derecha del bento (más estrecha): los accesos en dos columnas desde 384 px y
   * nunca en cuatro.
   */
  narrow?: boolean;
  className?: string;
};

/**
 * Franja "Practicar": Supervivencia, Diálogos, Historias y Escuchar a la vista; "Ver todo" despliega
 * Pronunciar y Gramática. Cada acceso lleva a lo siguiente que toca (la partida a medias, el
 * diálogo o la historia recomendados) con un resumen debajo.
 */
export function PracticeStrip({
  dialogues,
  stories,
  listening,
  pronunciation,
  grammar,
  narrow = false,
  className = '',
}: PracticeStripProps) {
  const [showAll, setShowAll] = useState(false);
  const moreId = useId();
  const grid = `grid gap-2 ${narrow ? '@sm:grid-cols-2' : '@lg:grid-cols-2 @4xl:grid-cols-4'}`;

  return (
    <nav
      aria-labelledby="practice-strip-title"
      className={cellClasses('default', `@container flex flex-col gap-2.5 ${className}`)}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="practice-strip-title" className="text-lg font-extrabold">
          Practicar
        </h2>
        <button
          type="button"
          aria-expanded={showAll}
          aria-controls={moreId}
          onClick={() => setShowAll((open) => !open)}
          className={`-my-3 flex min-h-11 items-center rounded-xl px-2 text-sm font-extrabold text-primary hover:underline ${focusRing}`}
        >
          {showAll ? 'Ver menos' : 'Ver todo'}
        </button>
      </div>
      <ul className={grid}>
        <SurvivalAccess />
        <DialoguesAccess dialogues={dialogues} />
        <StoriesAccess stories={stories} />
        <PracticeAccess
          to="/listening"
          title="Escuchar"
          icon={HeadphonesIcon}
          tile="bg-primary/15 text-primary"
          detail={
            listening && listening.sessionsCompleted > 0
              ? `${sessions(listening.sessionsCompleted)}${listening.bestScore !== null ? ` · Mejor: ${listening.bestScore}/10` : ''}`
              : 'Reconoce palabras sin verlas'
          }
        />
      </ul>
      {showAll && (
        <ul id={moreId} className={grid}>
          <PracticeAccess
            to="/pronunciation"
            title="Pronunciar"
            icon={MicIcon}
            tile="bg-accent/15 text-accent"
            detail={
              pronunciation && pronunciation.sessionsCompleted > 0
                ? `${sessions(pronunciation.sessionsCompleted)} · ${pronunciation.excellentTotal} ${pronunciation.excellentTotal === 1 ? 'ítem excelente' : 'ítems excelentes'}`
                : 'Escucha el modelo y dilo en voz alta'
            }
          />
          <PracticeAccess
            to="/grammar"
            title="Gramática"
            icon={GrammarIcon}
            tile="bg-primary/15 text-primary"
            detail={`${grammar.passed}/${grammar.total} lecciones aprobadas`}
          />
        </ul>
      )}
    </nav>
  );
}

const sessions = (count: number) => (count === 1 ? '1 sesión' : `${count} sesiones`);

/** Marca de reto (contenido del nivel de inglés siguiente). */
const challenge = (
  <>
    {' · '}
    <span className="font-bold text-foreground">
      <span aria-hidden="true">🔥 </span>Reto
    </span>
  </>
);

function SurvivalAccess() {
  const status = useSurvivalStatus();
  const data = status.data;
  let to = '/survival';
  let detail: ReactNode = 'Juega y bate tu récord';
  if (data?.unlocked) {
    if (data.openRunId) {
      to = `/survival/${data.openRunId}`;
      detail = 'Tienes una partida a medias';
    } else if (data.bestScore > 0) {
      detail = `Tu récord: ${data.bestScore === 1 ? '1 acierto' : `${data.bestScore} aciertos`}`;
    } else {
      detail = 'Aún no tienes récord. ¡Estrénalo!';
    }
  } else if (data) {
    detail = (
      <>
        <span aria-hidden="true">🔒 </span>
        {Math.min(data.startedWords, data.requiredWords)}/{data.requiredWords} palabras para
        desbloquear
      </>
    );
  }
  return (
    <PracticeAccess
      to={to}
      title="Supervivencia"
      icon={HeartIcon}
      tile="bg-accent/15 text-accent"
      detail={detail}
    />
  );
}

function DialoguesAccess({ dialogues }: { dialogues: DashboardDialoguesDto }) {
  const { next, completed, total } = dialogues;
  return (
    <PracticeAccess
      to={next ? `/dialogues/${next.slug}` : '/dialogues'}
      title="Diálogos"
      icon={ChatIcon}
      tile="bg-primary/15 text-primary"
      detail={
        next ? (
          <>
            {next.title}
            {next.isChallenge && challenge}
          </>
        ) : total > 0 && completed >= total ? (
          '¡Completaste todos los diálogos!'
        ) : (
          'Conversa en inglés'
        )
      }
    />
  );
}

function StoriesAccess({ stories }: { stories: DashboardStoriesDto }) {
  const { next, endingsTotal } = stories;
  return (
    <PracticeAccess
      to={next ? `/stories/${next.slug}` : '/stories'}
      title="Historias"
      icon={StoryBookIcon}
      tile="bg-gold-fill/25 text-gold"
      detail={
        next ? (
          <>
            {next.title}
            {next.isChallenge && challenge}
          </>
        ) : endingsTotal > 0 ? (
          '¡Descubriste todos los finales!'
        ) : (
          'Pronto habrá historias para leer'
        )
      }
    />
  );
}

type PracticeAccessProps = {
  to: string;
  title: string;
  icon: ComponentType<IconProps>;
  /** Fondo y color del cuadro del ícono. */
  tile: string;
  detail: ReactNode;
};

function PracticeAccess({ to, title, icon: Icon, tile, detail }: PracticeAccessProps) {
  return (
    <li className="min-w-0">
      <Link
        to={to}
        className={`flex min-h-16 items-center gap-3 rounded-2xl p-2 text-foreground transition hover:bg-primary/10 ${focusRing}`}
      >
        <span
          aria-hidden="true"
          className={`flex size-12 flex-none items-center justify-center rounded-xl ${tile}`}
        >
          <Icon />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <strong className="font-extrabold">{title}</strong>{' '}
          <span className="text-sm break-words text-muted">{detail}</span>
        </span>
      </Link>
    </li>
  );
}
