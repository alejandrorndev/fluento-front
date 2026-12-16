import { progressFixture } from '@/test/fixtures/progress';
import type { SurvivalAnswerResultDto, SurvivalExerciseDto, SurvivalRunDto } from './api';
import { applySurvivalAnswer, isNewRecord, livesLabel, runOf } from './survival-state';

const exercise = (exerciseId: string): SurvivalExerciseDto => ({
  exerciseId,
  type: 'choice',
  isNew: false,
  isRetry: false,
  answered: false,
  word: { id: 'w-1', term: 'postpone', partOfSpeech: 'verb', cefrLevel: 'B1' },
  prompt: { exampleEn: 'We had to postpone the meeting.' },
  options: [{ id: 'o-1', text: 'posponer' }],
  presentation: null,
  result: null,
  needsHint: false,
  hint: { eliminatedOptionIds: [] },
});

const run: SurvivalRunDto = {
  id: 'run-1',
  status: 'open',
  finishedReason: null,
  lives: 3,
  maxLives: 5,
  score: 4,
  bestScore: 6,
  exercise: exercise('ex-1'),
  pointsAwarded: 0,
};

const result = (overrides: Partial<SurvivalAnswerResultDto>): SurvivalAnswerResultDto => ({
  correct: true,
  correctAnswer: { term: 'postpone', meaningEs: 'posponer', text: 'posponer' },
  lives: 3,
  score: 5,
  finished: false,
  finishedReason: null,
  pointsAwarded: 0,
  isNewRecord: false,
  nextExercise: exercise('ex-2'),
  newAchievements: [],
  progress: progressFixture({ pointsAwarded: 0 }),
  ...overrides,
});

describe('applySurvivalAnswer', () => {
  it('con un acierto suma y pasa al siguiente ejercicio', () => {
    expect(applySurvivalAnswer(run, result({}))).toEqual({
      ...run,
      score: 5,
      exercise: exercise('ex-2'),
    });
  });

  it('con un fallo quita la vida', () => {
    const next = applySurvivalAnswer(run, result({ correct: false, lives: 2, score: 4 }));
    expect(next.lives).toBe(2);
    expect(next.score).toBe(4);
    expect(next.status).toBe('open');
  });

  it('al terminar guarda el motivo, los puntos y el récord nuevo, sin ejercicio', () => {
    const next = applySurvivalAnswer(
      run,
      result({
        score: 7,
        lives: 0,
        finished: true,
        finishedReason: 'lost',
        pointsAwarded: 35,
        isNewRecord: true,
        nextExercise: null,
      }),
    );
    expect(next).toMatchObject({
      status: 'finished',
      finishedReason: 'lost',
      exercise: null,
      pointsAwarded: 35,
      bestScore: 7,
    });
  });

  it('sin récord nuevo conserva el anterior', () => {
    const next = applySurvivalAnswer(
      run,
      result({ finished: true, finishedReason: 'cleared', nextExercise: null }),
    );
    expect(next.bestScore).toBe(6);
  });
});

describe('isNewRecord', () => {
  it('solo superar el récord cuenta, empatarlo no', () => {
    expect(isNewRecord(run, { ...run, score: 7 })).toBe(true);
    expect(isNewRecord(run, { ...run, score: 6 })).toBe(false);
  });
});

describe('livesLabel', () => {
  it('describe las vidas para lectores de pantalla', () => {
    expect(livesLabel(3, 5)).toBe('3 de 5 vidas');
    expect(livesLabel(0, 1)).toBe('0 de 1 vida');
  });
});

describe('runOf', () => {
  it('deja solo la partida de la respuesta de "Terminar partida", sin logros ni progress', () => {
    const finished: SurvivalRunDto = {
      ...run,
      status: 'finished',
      finishedReason: 'abandoned',
      exercise: null,
      pointsAwarded: 20,
    };
    const response = {
      ...finished,
      newAchievements: [],
      progress: progressFixture({ pointsAwarded: 0 }),
    };

    expect(runOf(response)).toEqual(finished);
  });
});
