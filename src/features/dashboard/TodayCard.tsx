import type { ReactNode } from 'react';
import { LEVEL_WELCOME_ID } from '@/features/profile/levels';
import { LearnMore } from '@/features/study/LearnMore';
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
  /** Sin nivel elegido no se puede estudiar: la bienvenida de arriba lo pide primero. */
  levelChosen: boolean;
};

/**
 * Lo que toca hoy: retomar, estudiar (con selector de tema) o, al día, la fecha del próximo repaso
 * y la invitación a una sesión extra.
 */
export function TodayCard({ today, studiedToday, levelChosen }: TodayCardProps) {
  const pending = today.dueReviews + today.newWordsAvailable;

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
      {!levelChosen ? (
        <ChooseLevelFirst />
      ) : today.openSessionId ? (
        <OpenSession sessionId={today.openSessionId} />
      ) : pending > 0 ? (
        <ReadyToStudy dueReviews={today.dueReviews} newWords={today.newWordsAvailable} />
      ) : (
        <UpToDate nextReviewOn={today.nextReviewOn} unseenWords={today.unseenWords} />
      )}
    </Card>
  );
}

function ChooseLevelFirst() {
  return (
    <div className="flex flex-col items-center gap-3 text-center @lg:flex-row @lg:text-left">
      <span aria-hidden="true" className="text-5xl">
        🔒
      </span>
      <div className="flex flex-1 flex-col gap-1">
        <p className="text-xl font-bold">Primero elige tu nivel</p>
        <p className="text-muted">
          Así te mostramos las palabras que te tocan. Elígelo arriba y empieza a estudiar.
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

function UpToDate({
  nextReviewOn,
  unseenWords,
}: {
  nextReviewOn: string | null;
  unseenWords: number;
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
      <LearnMore unseenWords={unseenWords} />
      <ButtonLink to="/vocabulary" variant="secondary">
        Mi vocabulario
      </ButtonLink>
    </div>
  );
}
