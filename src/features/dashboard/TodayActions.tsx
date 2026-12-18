import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { LEVEL_WELCOME_ID } from '@/features/profile/levels';
import { LearnMore } from '@/features/study/LearnMore';
import { LevelExhaustedNotice } from '@/features/study/NothingToStudyNotices';
import { useStartSession } from '@/features/study/queries';
import { StudyLauncher } from '@/features/study/StudyLauncher';
import { formatCalendarDate } from '@/shared/lib/dates';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import type { DashboardTodayDto } from './api';
import { getTodayState, primaryLabel, quickSummary } from './today-plan';

type TodayActionsProps = {
  today: DashboardTodayDto;
  studiedToday: boolean;
  currentStreak: number;
  /**
   * Sin nivel elegido se avisa y se enlaza a la bienvenida de arriba, pero no se bloquea: se
   * estudia con el nivel actual (A1 por defecto).
   */
  levelChosen: boolean;
  /** Nivel de inglés actual: la sesión reto es del siguiente. */
  cefrLevel?: string;
};

/**
 * El botón principal del Inicio y lo que lo rodea: retomar, estudiar (con el tema plegado) o, al
 * día, la fecha del próximo repaso y la sesión extra. Si ya vio todas las palabras de su nivel de
 * inglés, lo avisa (con la sesión reto); si tiene palabras en pausa, enlaza a ellas. Sin nivel
 * elegido, además, invita a elegirlo sin impedir estudiar. El estado sale de `getTodayState`.
 */
export function TodayActions({
  today,
  studiedToday,
  currentStreak,
  levelChosen,
  cefrLevel,
}: TodayActionsProps) {
  const state = getTodayState(today, { studiedToday, currentStreak });
  const { plan, levelExhausted, pausedWords } = state;
  const label = primaryLabel(state);

  return (
    <div className="flex flex-col gap-4">
      {!levelChosen && <ChooseLevelNotice cefrLevel={cefrLevel ?? 'A1'} />}
      {plan.kind === 'open' ? (
        <OpenSession sessionId={plan.sessionId} label={label ?? 'Continuar'} />
      ) : plan.kind === 'study' ? (
        <ReadyToStudy
          dueReviews={plan.dueReviews}
          newWords={plan.newWords}
          label={label ?? 'Estudiar ahora'}
          streakAtStake={state.streakAtStake}
        />
      ) : (
        <UpToDate
          nextReviewOn={plan.nextReviewOn}
          unseenWords={plan.unseenWords}
          cefrLevel={cefrLevel}
          levelExhausted={levelExhausted}
        />
      )}
      {levelExhausted && plan.kind === 'study' && <LevelExhaustedNotice currentLevel={cefrLevel} />}
      {pausedWords > 0 && <PausedWordsLink count={pausedWords} />}
    </div>
  );
}

/** Aviso sin bloqueo: aún no eligió su nivel de inglés; enlaza a la bienvenida de arriba. */
function ChooseLevelNotice({ cefrLevel }: { cefrLevel: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-primary/10 px-4 py-2.5">
      <span aria-hidden="true" className="pt-1 text-2xl leading-none">
        🧭
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <p className="font-bold">Aún no elegiste tu nivel de inglés</p>
          <a
            href={`#${LEVEL_WELCOME_ID}`}
            className="-mx-2 inline-flex min-h-11 items-center rounded-xl px-2 text-sm font-extrabold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Elegir nivel
          </a>
        </div>
        <p className="text-sm text-muted">
          {`Mientras tanto estudias en ${cefrLevel}. Elígelo arriba.`}
        </p>
      </div>
    </div>
  );
}

function OpenSession({ sessionId, label }: { sessionId: string; label: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <ButtonLink to={`/study/${sessionId}`} className="min-h-14 w-full text-lg font-extrabold">
        {label}
      </ButtonLink>
      <p className="text-center text-sm font-semibold text-muted">
        <span aria-hidden="true">📖 </span>
        <span className="font-bold text-foreground">Tienes una sesión a medias</span>. Sigue donde
        la dejaste.
      </p>
    </div>
  );
}

/** "12 repasos y 10 palabras nuevas te esperan", con singulares y sin las partes en cero. */
function pendingMessage(dueReviews: number, newWords: number): ReactNode {
  const parts: ReactNode[] = [];
  if (dueReviews > 0) {
    parts.push(
      <span key="reviews">
        <strong className="font-extrabold text-primary">{dueReviews}</strong>{' '}
        {dueReviews === 1 ? 'repaso' : 'repasos'}
      </span>,
    );
  }
  if (newWords > 0) {
    parts.push(
      <span key="new">
        <strong className="font-extrabold text-primary">{newWords}</strong>{' '}
        {newWords === 1 ? 'palabra nueva' : 'palabras nuevas'}
      </span>,
    );
  }
  const single = parts.length === 1 && dueReviews + newWords === 1;
  return (
    <>
      {parts.length === 2 ? [parts[0], ' y ', parts[1]] : parts}{' '}
      {single ? 'te espera' : 'te esperan'}
    </>
  );
}

function ReadyToStudy({
  dueReviews,
  newWords,
  label,
  streakAtStake,
}: {
  dueReviews: number;
  newWords: number;
  label: string;
  streakAtStake: boolean;
}) {
  const start = useStartSession();
  return (
    <StudyLauncher
      start={start}
      startLabel={label}
      compact
      hint={
        streakAtStake ? quickSummary(dueReviews, newWords) : pendingMessage(dueReviews, newWords)
      }
    />
  );
}

/** "3 palabras en pausa": enlace a Mi vocabulario filtrado por las palabras en pausa. */
function PausedWordsLink({ count }: { count: number }) {
  return (
    <Link
      to="/vocabulary?scope=paused"
      className="self-center rounded-xl px-2 py-1 text-sm font-bold text-muted underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span aria-hidden="true">⏸️ </span>
      {count} {count === 1 ? 'palabra en pausa' : 'palabras en pausa'}
    </Link>
  );
}

/**
 * Al día (nada pendiente): compacto para no alargar la celda. "¡Estás al día!" con el próximo
 * repaso y, en una fila, "Aprender más palabras" y "Sesión reto" (el tema, plegado).
 */
function UpToDate({
  nextReviewOn,
  unseenWords,
  cefrLevel,
  levelExhausted,
}: {
  nextReviewOn: string | null;
  unseenWords: number;
  cefrLevel?: string;
  /** Sin palabras nuevas de su nivel: en lugar de la sesión extra, el aviso con la sesión reto. */
  levelExhausted: boolean;
}) {
  return (
    <div className="flex flex-col gap-3 short:gap-1.5">
      <div className="flex flex-col gap-0.5">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <p className="text-xl font-extrabold text-success-strong">¡Estás al día!</p>
          <Link
            to="/vocabulary"
            className="-mx-2 inline-flex min-h-11 items-center rounded-xl px-2 text-sm font-bold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Mi vocabulario
          </Link>
        </div>
        <p className="text-sm font-semibold text-muted">
          {nextReviewOn ? (
            <>
              Tu próximo repaso es el{' '}
              <strong className="font-extrabold text-foreground">
                {formatCalendarDate(nextReviewOn)}
              </strong>
              .
            </>
          ) : unseenWords === 0 ? (
            'No tienes repasos pendientes.'
          ) : (
            'Por hoy no te quedan palabras nuevas. Vuelve mañana: te esperan otras.'
          )}
        </p>
      </div>
      {levelExhausted ? (
        <LevelExhaustedNotice currentLevel={cefrLevel} />
      ) : (
        <LearnMore unseenWords={unseenWords} currentLevel={cefrLevel} inline />
      )}
    </div>
  );
}
