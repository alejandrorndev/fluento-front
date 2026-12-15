import { progressFixture } from '@/test/fixtures/progress';
import { toStoryNode } from '@/test/fixtures/stories';
import type { StoryAnswerResultDto, StoryDecisionResultDto, StoryRunDto } from './api';
import { canDecide, createReaderState, isQuestionPending, readerReducer } from './reader-state';

const run = (nodeId: string, status: StoryRunDto['status'] = 'active'): StoryRunDto => ({
  id: 'run-1',
  storySlug: 'the-lost-laptop',
  status,
  node: toStoryNode(nodeId),
  answer: null,
  correctAnswers: 0,
  questions: 0,
});

const correct: StoryAnswerResultDto = {
  correct: true,
  correctOptionId: 'q1-b',
  correctAnswer: 'She has a big presentation',
  explanationEs: 'El texto dice…',
  pointsAwarded: 5,
  stats: { totalPoints: 100, gameLevel: 2 },
  progress: progressFixture({ pointsAwarded: 5, totalPoints: 100 }),
};

const decided = (nodeId: string, finished = false): StoryDecisionResultDto => ({
  node: toStoryNode(nodeId),
  finished,
  summary: null,
  stats: { totalPoints: 100, gameLevel: 2 },
  newAchievements: [],
  progress: progressFixture({ pointsAwarded: 0, totalPoints: 100 }),
});

describe('estado de la lectura', () => {
  it('con pregunta pendiente no se puede decidir; al responder, sí', () => {
    let state = createReaderState(run('s1'), false);
    expect(isQuestionPending(state)).toBe(true);
    expect(canDecide(state)).toBe(false);

    state = readerReducer(state, { type: 'answered', optionId: 'q1-b', result: correct });
    expect(isQuestionPending(state)).toBe(false);
    expect(canDecide(state)).toBe(true);
    expect(state.points).toBe(5);

    // Una segunda respuesta no cambia nada.
    expect(readerReducer(state, { type: 'answered', optionId: 'q1-a', result: correct })).toBe(
      state,
    );
  });

  it('un 409 "ya respondida" también desbloquea la decisión', () => {
    const state = readerReducer(createReaderState(run('s2-call'), true), {
      type: 'already-answered',
    });
    expect(state.answer).toEqual({ status: 'already' });
    expect(canDecide(state)).toBe(true);
  });

  it('al retomar con la pregunta ya respondida muestra la corrección y deja decidir', () => {
    const state = createReaderState(
      {
        ...run('s2-call'),
        answer: {
          optionId: 'q2-b',
          correct: false,
          correctOptionId: 'q2-a',
          correctAnswer: 'To Northgate, the last stop',
          explanationEs: 'El hombre dice…',
        },
      },
      true,
    );
    expect(state.answer?.status).toBe('answered');
    if (state.answer?.status !== 'answered') return;
    expect(state.answer.optionId).toBe('q2-b');
    expect(state.answer.result.correctOptionId).toBe('q2-a');
    expect(state.answer.result.pointsAwarded).toBe(0);
    expect(canDecide(state)).toBe(true);
  });

  it('un nodo sin pregunta deja decidir enseguida', () => {
    expect(canDecide(createReaderState(run('s2-run'), false))).toBe(true);
  });

  it('decidir avanza de nodo, limpia la respuesta y sube el paso', () => {
    let state = createReaderState(run('s1'), false);
    state = readerReducer(state, { type: 'answered', optionId: 'q1-b', result: correct });
    state = readerReducer(state, { type: 'decided', result: decided('s2-call') });
    expect(state.node.nodeId).toBe('s2-call');
    expect(state.step).toBe(1);
    expect(state.answer).toBeNull();
    expect(state.points).toBe(5);
    expect(state.ending).toBeNull();
  });

  it('llegar a un final guarda el resumen y los logros', () => {
    const state = readerReducer(createReaderState(run('s2-run'), false), {
      type: 'decided',
      result: decided('end-happy', true),
    });
    expect(state.ending).toEqual({ summary: null, newAchievements: [] });
    expect(canDecide(state)).toBe(false);
  });

  it('retomar una lectura terminada empieza en su final', () => {
    const state = createReaderState(run('end-late', 'completed'), true);
    expect(state.ending).toEqual({ summary: null, newAchievements: [] });
  });
});
