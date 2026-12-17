import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { LEVEL_WELCOME_ID } from '@/features/profile/levels';
import { LearnMore } from '@/features/study/LearnMore';
import { LevelExhaustedNotice } from '@/features/study/NothingToStudyNotices';
import { useStartSession } from '@/features/study/queries';
import { StudyLauncher } from '@/features/study/StudyLauncher';
import { formatCalendarDate } from '@/shared/lib/dates';
import { buttonClasses } from '@/shared/ui/button-classes';
import { ButtonLink } from '@/shared/ui/ButtonLink';
import { Card } from '@/shared/ui/Card';
import type { DashboardTodayDto } from './api';

type TodayCardProps = {
  today: DashboardTodayDto;
  studiedToday: boolean;
  /**
   * Sin nivel elegido se avisa y se enlaza a la bienvenida de arriba, pero no se bloquea: se
   * estudia con el nivel actual (A1 por defecto).
   */
  levelChosen: boolean;
  /** Nivel de inglés actual: la sesión reto es del siguiente. */
  cefrLevel?: string;
};

/**
 * Lo que toca hoy: retomar, estudiar (con selector de tema) o, al día, la fecha del próximo repaso
 * y la invitación a una sesión extra. Si ya vio todas las palabras de su nivel de inglés, lo avisa
 * (con la sesión reto); si tiene palabras en pausa, enlaza a ellas. Sin nivel elegido, además,
 * invita a elegirlo sin impedir estudiar.
 */
export function TodayCard({ today, studiedToday, levelChosen, cefrLevel }: TodayCardProps) {
  const pending = today.dueReviews + today.newWordsAvailable;
  const levelExhausted = !today.openSessionId && today.levelExhausted === true;
  const pausedWords = today.pausedWords ?? 0;

  return (
    <Card className="@container relative flex flex-col gap-4 overflow-hidden border-primary/40 pt-7 sm:pt-8">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-2 bg-brand-warm" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-extrabold">Hoy</h2>
        {studiedToday && (
          <p className="inline-flex items-center gap-1 rounded-full border-2 border-success/50 bg-success/10 px-3 py-1 text-sm font-extrabold text-foreground motion-safe:animate-pop">
            <span aria-hidden="true">✅</span> Meta de hoy cumplida
          </p>
        )}
      </div>
      {!levelChosen && <ChooseLevelNotice cefrLevel={cefrLevel ?? 'A1'} />}
      {today.openSessionId ? (
        <OpenSession sessionId={today.openSessionId} />
      ) : pending > 0 ? (
        <ReadyToStudy dueReviews={today.dueReviews} newWords={today.newWordsAvailable} />
      ) : (
        <UpToDate
          nextReviewOn={today.nextReviewOn}
          unseenWords={today.unseenWords}
          cefrLevel={cefrLevel}
          levelExhausted={levelExhausted}
        />
      )}
      {levelExhausted && pending > 0 && <LevelExhaustedNotice currentLevel={cefrLevel} />}
      {pausedWords > 0 && <PausedWordsLink count={pausedWords} />}
    </Card>
  );
}

/** Aviso sin bloqueo: aún no eligió su nivel de inglés; enlaza a la bienvenida de arriba. */
function ChooseLevelNotice({ cefrLevel }: { cefrLevel: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl bg-primary/10 px-4 py-3 text-center @lg:flex-row @lg:text-left">
      <span aria-hidden="true" className="text-3xl">
        🧭
      </span>
      <div className="flex flex-1 flex-col gap-1">
        <p className="font-bold">Aún no elegiste tu nivel de inglés</p>
        <p className="text-sm text-muted">
          {`Mientras tanto estudias en ${cefrLevel}. Elígelo arriba para ver las palabras que te tocan.`}
        </p>
      </div>
      <a href={`#${LEVEL_WELCOME_ID}`} className={buttonClasses('secondary', 'w-full @lg:w-auto')}>
        Elegir nivel
      </a>
    </div>
  );
}

function OpenSession({ sessionId }: { sessionId: string }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center @lg:flex-row @lg:text-left">
      <span aria-hidden="true" className="text-5xl">
        📖
      </span>
      <div className="flex flex-1 flex-col gap-1">
        <p className="text-xl font-bold">Tienes una sesión a medias</p>
        <p className="text-muted">Sigue donde la dejaste.</p>
      </div>
      <ButtonLink to={`/study/${sessionId}`} className="w-full text-lg @lg:w-auto">
        Continuar
      </ButtonLink>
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

function ReadyToStudy({ dueReviews, newWords }: { dueReviews: number; newWords: number }) {
  const start = useStartSession();
  return (
    <div className="flex flex-col gap-4">
      <p className="text-xl font-bold">
        <span aria-hidden="true">🎯 </span>
        {pendingMessage(dueReviews, newWords)}
      </p>
      <StudyLauncher start={start} startLabel="Estudiar ahora" />
    </div>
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
    <div className="flex flex-col items-center gap-3 text-center">
      <span aria-hidden="true" className="text-6xl motion-safe:animate-pop">
        🏆
      </span>
      <p className="text-2xl font-extrabold text-success-strong">¡Estás al día!</p>
      <p className="font-semibold text-muted">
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
      {levelExhausted ? (
        <LevelExhaustedNotice currentLevel={cefrLevel} />
      ) : (
        <LearnMore unseenWords={unseenWords} currentLevel={cefrLevel} />
      )}
      <ButtonLink to="/vocabulary" variant="secondary">
        Mi vocabulario
      </ButtonLink>
    </div>
  );
}
