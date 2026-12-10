import { createStudyApi } from '@/test/fixtures/study';
import type { AnswerResultDto } from './api';
import { applyAnswerResult, applySummary, nextExercise } from './session-state';

describe('estado de la sesión', () => {
  const initial = () => createStudyApi().session;

  it('nextExercise devuelve el primer ejercicio sin responder', () => {
    const api = createStudyApi();
    expect(nextExercise(api.session)?.exerciseId).toBe('ex-1');
    api.answerInOrder([true, true, true]);
    expect(nextExercise(api.session)).toBeUndefined();
  });

  it('applyAnswerResult marca el ejercicio, agrega el reintento al final y actualiza el progreso', () => {
    const session = initial();
    const api = createStudyApi();
    const answer = api.answer('ex-3', 'wrong') as AnswerResultDto;

    const updated = applyAnswerResult(session, answer);

    const answered = updated.exercises.find((e) => e.exerciseId === 'ex-3')!;
    expect(answered.answered).toBe(true);
    expect(answered.result).toEqual({
      exerciseId: 'ex-3',
      isCorrect: false,
      answerGiven: 'wrong',
      correctAnswer: 'deadline',
      word: answer.word,
      points: answer.points,
      review: answer.review,
    });
    expect(updated.exercises.map((e) => e.exerciseId)).toEqual([
      'ex-1',
      'ex-2',
      'ex-3',
      'ex-3-retry',
    ]);
    expect(updated.progress).toEqual(answer.sessionProgress);
    // Los totales del usuario no se guardan en el ejercicio.
    expect(answered.result).not.toHaveProperty('stats');
    // No muta la sesión original.
    expect(session.exercises).toHaveLength(3);

    // Aplicar dos veces la misma respuesta no duplica el reintento.
    expect(applyAnswerResult(updated, answer).exercises).toHaveLength(4);
  });

  it('applySummary cierra la sesión con el resumen', () => {
    const summary = {
      pointsEarned: 5,
      correctCount: 1,
      wrongCount: 0,
      newWords: 1,
      missedWords: [],
      dailyBonus: 0,
      levelBefore: 1,
      levelAfter: 1,
      streakBefore: 1,
      streakAfter: 1,
      totalPoints: 40,
      isNewStreakRecord: false,
    };
    const updated = applySummary(initial(), summary);
    expect(updated.status).toBe('completed');
    expect(updated.summary).toBe(summary);
  });
});
