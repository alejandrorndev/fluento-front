import { useEffect, useRef, useState } from 'react';
import type { AchievementDto } from '@/features/achievements/api';
import { AnswerErrorAlert } from '@/features/study/parts';
import { useSound } from '@/shared/sound';
import type {
  DialogueDetailDto,
  DialogueNodeDto,
  DialogueQuality,
  DialogueRunDto,
  DialogueRunSummaryDto,
  DialogueTurnResultDto,
} from './api';
import { DialogueErrorCode } from './api';
import { CharacterBubble, TurnFeedback, UserBubble } from './ChatBubbles';
import { DialogueSummary } from './DialogueSummary';
import { qualityInfo } from './labels';
import { useSubmitDialogueChoice } from './queries';
import { SayYourAnswer } from './SayYourAnswer';
import { SpeakButton } from '@/shared/speech/SpeakButton';

type Entry =
  | { kind: 'character'; key: string; textEn: string; textEs: string }
  | { kind: 'user'; key: string; textEn: string; quality: DialogueQuality };

type Finished = { summary: DialogueRunSummaryDto; newAchievements: AchievementDto[] };

type DialogueChatProps = {
  dialogue: DialogueDetailDto;
  run: DialogueRunDto;
  repeating: boolean;
  onRepeat: () => void;
  /** La partida ya había terminado (409): la página muestra el aviso. */
  onRunFinished: () => void;
  /** La opción no era del nodo actual (400): la página vuelve a pedir la partida. */
  onOutOfSync: () => void;
};

/**
 * Partida sin errores: ningún turno `wrong`. Si se retomó (hay turnos de antes sin calidad), lo
 * decide el resumen del servidor: todos los turnos con la mejor respuesta.
 */
function isPerfectRun(turns: (DialogueQuality | null)[], summary: DialogueRunSummaryDto): boolean {
  if (turns.includes(null)) return summary.points >= 5 * summary.turns;
  return !turns.includes('wrong');
}

const characterEntry = (node: DialogueNodeDto, turn: number): Entry => ({
  kind: 'character',
  key: `c-${turn}-${node.nodeId}`,
  textEn: node.textEn,
  textEs: node.textEs,
});

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

/**
 * La conversación: burbujas del personaje y tuyas, las 3 opciones (teclas 1–3), la corrección de
 * cada turno con "Continuar" y, al terminar, el resumen. El historial vive aquí: al retomar una
 * partida se empieza desde la frase actual del personaje.
 */
export function DialogueChat({
  dialogue,
  run,
  repeating,
  onRepeat,
  onRunFinished,
  onOutOfSync,
}: DialogueChatProps) {
  const { character } = run;
  const [entries, setEntries] = useState<Entry[]>(() => [characterEntry(run.node, run.turnCount)]);
  const [node, setNode] = useState(run.node);
  /** Calidad de cada turno respondido; `null` en los de antes de retomar. */
  const [turns, setTurns] = useState<(DialogueQuality | null)[]>(() =>
    Array.from({ length: run.turnCount }, () => null),
  );
  const [feedback, setFeedback] = useState<DialogueTurnResultDto | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [lastChoice, setLastChoice] = useState<string | null>(null);
  /** Opción reconocida con el 🎤; se confirma con un clic. */
  const [spokenChoice, setSpokenChoice] = useState<string | null>(null);
  const submit = useSubmitDialogueChoice(run.id);
  const play = useSound();
  /** Respuestas buenas seguidas en esta partida (sube el tono de `correct`). */
  const combo = useRef(0);

  const continueRef = useRef<HTMLButtonElement>(null);
  const choicesRef = useRef<HTMLDivElement>(null);
  const focusChoicesNext = useRef(false);

  const choosing = !feedback && !finished && !node.end && node.choices.length > 0;

  const choose = (choiceId: string) => {
    if (submit.isPending || !choosing) return;
    setLastChoice(choiceId);
    submit.mutate(choiceId, {
      onSuccess: (result) => {
        setEntries((current) => [
          ...current,
          {
            kind: 'user',
            key: `u-${current.length}`,
            textEn: result.chosenTextEn,
            quality: result.quality,
          },
        ]);
        setTurns((current) => [...current, result.quality]);
        setFeedback(result);
        // Suena con la corrección del turno: la mejor o aceptable es acierto; `wrong`, fallo.
        if (result.quality === 'wrong') {
          combo.current = 0;
          play('incorrect');
        } else {
          combo.current += 1;
          play('correct', { combo: combo.current });
        }
      },
      onError: (error) => {
        if (error.code === DialogueErrorCode.RunFinished) onRunFinished();
        else if (error.statusCode === 400) onOutOfSync();
      },
    });
  };

  const next = () => {
    if (!feedback) return;
    const nextNode = feedback.node;
    setEntries((current) => [...current, characterEntry(nextNode, turns.length)]);
    setAnnouncement(`${character.name} dice: ${nextNode.textEn}`);
    setNode(nextNode);
    if (feedback.finished && feedback.summary) {
      // Suena al aparecer el resumen (el "Continuar" del último turno lo muestra).
      play(isPerfectRun(turns, feedback.summary) ? 'perfect' : 'complete');
      setFinished({
        summary: feedback.summary,
        newAchievements: feedback.newAchievements,
      });
    } else {
      focusChoicesNext.current = true;
    }
    setFeedback(null);
    setSpokenChoice(null);
    submit.reset();
  };

  // Tras elegir, el foco pasa a "Continuar"; tras continuar, a las opciones del nuevo turno.
  useEffect(() => {
    if (feedback) continueRef.current?.focus();
  }, [feedback]);
  useEffect(() => {
    if (!focusChoicesNext.current) return;
    focusChoicesNext.current = false;
    choicesRef.current?.focus();
  }, [node]);

  // Teclas 1–3 mientras se elige.
  const chooseRef = useRef(choose);
  useEffect(() => {
    chooseRef.current = choose;
  });
  const { choices } = node;
  useEffect(() => {
    if (!choosing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target)) return;
      const index = Number(event.key) - 1;
      const choice = Number.isInteger(index) ? choices[index] : undefined;
      if (!choice) return;
      event.preventDefault();
      chooseRef.current(choice.id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [choices, choosing]);

  const answered = turns.length;
  const submitError =
    submit.error &&
    submit.error.code !== DialogueErrorCode.RunFinished &&
    submit.error.statusCode !== 400
      ? submit.error
      : null;

  return (
    <div className="flex flex-col gap-6">
      <GoalBar goalEs={dialogue.goalEs} turns={turns} current={finished ? null : answered + 1} />

      <div className="flex flex-col gap-4 rounded-3xl border-2 border-border bg-background/60 p-3 sm:p-5">
        <ol aria-label="Conversación" className="flex flex-col gap-4">
          {entries.map((entry, index) => (
            <li key={entry.key} className="flex flex-col">
              {entry.kind === 'character' ? (
                <CharacterBubble
                  character={character}
                  textEn={entry.textEn}
                  textEs={entry.textEs}
                  autoplay={index === entries.length - 1}
                />
              ) : (
                <UserBubble textEn={entry.textEn} quality={entry.quality} />
              )}
            </li>
          ))}
        </ol>
        <div aria-live="polite" className="sr-only">
          {announcement}
        </div>

        {feedback && <TurnFeedback result={feedback} onContinue={next} continueRef={continueRef} />}

        {choosing && (
          <div
            ref={choicesRef}
            tabIndex={-1}
            role="group"
            aria-labelledby="dialogue-choices-title"
            className="flex flex-col gap-3 rounded-3xl outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
          >
            <p id="dialogue-choices-title" className="font-extrabold text-muted">
              Elige tu respuesta
            </p>
            {choices.map((choice, index) => (
              <div key={choice.id} className="flex items-center gap-2">
                <button
                  type="button"
                  aria-keyshortcuts={String(index + 1)}
                  disabled={submit.isPending}
                  aria-busy={submit.isPending && lastChoice === choice.id}
                  onClick={() => choose(choice.id)}
                  className={`flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-lg font-bold shadow-[0_4px_0_0_var(--border)] transition hover:-translate-y-0.5 hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-y-0.5 active:shadow-none disabled:cursor-wait disabled:hover:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
                    submit.isPending && lastChoice === choice.id
                      ? 'border-primary bg-primary/15'
                      : spokenChoice === choice.id
                        ? 'border-primary bg-primary/15 ring-4 ring-primary/30'
                        : 'border-border bg-surface'
                  }`}
                >
                  <kbd
                    aria-hidden="true"
                    className="grid size-8 shrink-0 place-items-center rounded-lg border-2 border-border bg-background font-sans text-sm text-muted"
                  >
                    {index + 1}
                  </kbd>
                  <span className="sr-only">Opción {index + 1}: </span>
                  <span lang="en" className="min-w-0 break-words">
                    {choice.textEn}
                  </span>
                  {spokenChoice === choice.id && <span className="sr-only"> (la que entendí)</span>}
                </button>
                {/* Fuera del botón de la opción: oírla no la elige. */}
                <SpeakButton text={choice.textEn} size="sm" />
              </div>
            ))}
            <SayYourAnswer
              key={node.nodeId}
              choices={choices}
              disabled={submit.isPending}
              onMatch={setSpokenChoice}
            />
            <p className="hidden text-sm text-muted sm:block">
              Consejo: elige con las teclas 1 a 3 y sigue con Enter.
            </p>
          </div>
        )}

        {submitError && !submit.isPending && lastChoice && (
          <AnswerErrorAlert error={submitError} onRetry={() => choose(lastChoice)} />
        )}
      </div>

      {finished && (
        <DialogueSummary
          summary={finished.summary}
          newAchievements={finished.newAchievements}
          repeating={repeating}
          onRepeat={onRepeat}
        />
      )}
    </div>
  );
}

type GoalBarProps = {
  goalEs: string;
  turns: (DialogueQuality | null)[];
  /** Turno en curso, o `null` al terminar. */
  current: number | null;
};

/** Objetivo del diálogo y progreso: un punto por turno respondido, con el color de su calidad. */
function GoalBar({ goalEs, turns, current }: GoalBarProps) {
  const pipColor = (quality: DialogueQuality | null) =>
    quality === 'best'
      ? 'bg-success'
      : quality === 'ok'
        ? 'bg-gold-fill'
        : quality === 'wrong'
          ? 'bg-error'
          : 'bg-primary/50';
  return (
    <div className="flex flex-col gap-3 rounded-3xl border-2 border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <p className="flex min-w-0 items-start gap-2">
        <span aria-hidden="true" className="text-xl">
          🎯
        </span>
        <span className="min-w-0 break-words">
          <span className="font-extrabold text-primary">Objetivo: </span>
          {goalEs}
        </span>
      </p>
      <div className="flex shrink-0 items-center gap-3">
        <p className="font-bold whitespace-nowrap text-muted">
          {current === null ? (
            <span className="text-foreground">Terminado</span>
          ) : (
            <>
              Turno <span className="font-extrabold text-foreground">{current}</span>
            </>
          )}
        </p>
        <ol aria-label="Turnos respondidos" className="flex flex-wrap items-center gap-1.5">
          {turns.map((quality, index) => (
            <li
              key={index}
              className={`size-3.5 rounded-full shadow-[inset_0_-2px_0_0_rgb(0_0_0/0.15)] ${pipColor(quality)}`}
            >
              <span className="sr-only">
                Turno {index + 1}
                {quality ? `: ${qualityInfo[quality].short}` : ''}
              </span>
            </li>
          ))}
          {current !== null && (
            <li
              aria-hidden="true"
              className="size-3.5 rounded-full border-2 border-dashed border-primary motion-safe:animate-pulse"
            />
          )}
        </ol>
      </div>
    </div>
  );
}
