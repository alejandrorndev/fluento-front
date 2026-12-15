import type { AchievementDto } from '@/features/achievements/api';
import type {
  StoryAnswerResultDto,
  StoryDecisionResultDto,
  StoryNodeDto,
  StoryRunDto,
  StoryRunSummaryDto,
} from './api';
import { POINTS_PER_CORRECT } from './labels';

/** Lo que se muestra al responder: viene de `answer` o, al retomar, de `run.answer`. */
export type QuestionFeedback = Pick<
  StoryAnswerResultDto,
  'correct' | 'correctOptionId' | 'correctAnswer' | 'explanationEs' | 'pointsAwarded'
>;

/**
 * Respuesta a la pregunta del nodo actual. `already`: el servidor ya la tenía pero no llegó en la
 * lectura (409 `STORY_QUESTION_ALREADY_ANSWERED`, p. ej. respondida en otra pestaña).
 */
export type QuestionAnswer =
  { status: 'answered'; optionId: string; result: QuestionFeedback } | { status: 'already' };

export type ReaderEnding = {
  /** `null` al retomar una lectura que ya había terminado: no hay resumen. */
  summary: StoryRunSummaryDto | null;
  newAchievements: AchievementDto[];
};

export type ReaderState = {
  node: StoryNodeDto;
  /** Nodos avanzados en esta pantalla (0 = el primero que se ve); da la clave de la transición. */
  step: number;
  /** El primer nodo viene de retomar la lectura con `?run=`. */
  resumed: boolean;
  answer: QuestionAnswer | null;
  /** Puntos de las preguntas acertadas en esta pantalla (se suman al total al llegar a un final). */
  points: number;
  ending: ReaderEnding | null;
};

export type ReaderAction =
  | { type: 'answered'; optionId: string; result: StoryAnswerResultDto }
  | { type: 'already-answered' }
  | { type: 'decided'; result: StoryDecisionResultDto };

export function createReaderState(run: StoryRunDto, resumed: boolean): ReaderState {
  const saved = run.node.question ? run.answer : null;
  return {
    node: run.node,
    step: 0,
    resumed,
    answer: saved
      ? {
          status: 'answered',
          optionId: saved.optionId,
          result: {
            correct: saved.correct,
            correctOptionId: saved.correctOptionId,
            correctAnswer: saved.correctAnswer,
            explanationEs: saved.explanationEs,
            pointsAwarded: saved.correct ? POINTS_PER_CORRECT : 0,
          },
        }
      : null,
    points: 0,
    ending: run.node.ending ? { summary: null, newAchievements: [] } : null,
  };
}

export function readerReducer(state: ReaderState, action: ReaderAction): ReaderState {
  switch (action.type) {
    case 'answered':
      if (state.answer || !state.node.question) return state;
      return {
        ...state,
        answer: { status: 'answered', optionId: action.optionId, result: action.result },
        points: state.points + action.result.pointsAwarded,
      };
    case 'already-answered':
      if (state.answer || !state.node.question) return state;
      return { ...state, answer: { status: 'already' } };
    case 'decided': {
      const { result } = action;
      return {
        ...state,
        node: result.node,
        step: state.step + 1,
        answer: null,
        ending:
          result.finished || result.node.ending
            ? { summary: result.summary ?? null, newAchievements: result.newAchievements }
            : null,
      };
    }
  }
}

/** La pregunta del nodo está sin responder: la decisión espera. */
export function isQuestionPending(state: ReaderState): boolean {
  return state.node.question !== null && state.answer === null;
}

/** Se puede decidir: hay decisión, la pregunta (si la hay) está respondida y no es un final. */
export function canDecide(state: ReaderState): boolean {
  return state.ending === null && state.node.decision !== null && !isQuestionPending(state);
}
