import type { GrammarExerciseDto } from './api';
import {
  isAnswerComplete,
  percentOf,
  resultsById,
  resumeIndex,
  sentenceFrom,
  toAnswerBody,
} from './practice-state';

const exercises: GrammarExerciseDto[] = [
  {
    exerciseId: 'e1',
    type: 'choice',
    promptEn: 'I ___ ready.',
    options: [
      { id: 'o1', text: 'am' },
      { id: 'o2', text: 'is' },
    ],
  },
  {
    exerciseId: 'e2',
    type: 'order',
    promptEs: 'Ordena: Ella está cansada.',
    words: [
      { id: 'w1', text: 'tired' },
      { id: 'w2', text: 'she' },
      { id: 'w3', text: 'is' },
    ],
  },
];

describe('práctica de gramática', () => {
  it('la respuesta está lista con la opción elegida o con todas las fichas puestas', () => {
    const [choice, order] = exercises;
    expect(isAnswerComplete(choice, undefined)).toBe(false);
    expect(isAnswerComplete(choice, { optionId: 'o1' })).toBe(true);
    expect(isAnswerComplete(order, { wordIds: ['w2', 'w3'] })).toBe(false);
    expect(isAnswerComplete(order, { wordIds: ['w2', 'w3', 'w1'] })).toBe(true);
    expect(isAnswerComplete(order, { optionId: 'o1' })).toBe(false);
  });

  it('arma el cuerpo de una respuesta', () => {
    expect(toAnswerBody('e2', { wordIds: ['w2', 'w3', 'w1'] })).toEqual({
      exerciseId: 'e2',
      wordIds: ['w2', 'w3', 'w1'],
    });
  });

  it('retoma en el primer ejercicio sin respuesta; con todo respondido, en el último', () => {
    expect(resumeIndex(exercises, {})).toBe(0);
    expect(resumeIndex(exercises, { e1: true })).toBe(1);
    expect(resumeIndex(exercises, { e2: true })).toBe(0);
    expect(resumeIndex(exercises, { e1: true, e2: true })).toBe(1);
    expect(resumeIndex([], {})).toBe(0);
  });

  it('indexa las respuestas guardadas por ejercicio', () => {
    const result = {
      exerciseId: 'e1',
      type: 'choice' as const,
      correct: true,
      answerGiven: 'am',
      correctAnswer: 'am',
      explanationEs: null,
      translationEs: null,
    };
    expect(resultsById([result])).toEqual({ e1: result });
  });

  it('sentenceFrom ignora ids desconocidos', () => {
    expect(sentenceFrom([{ id: 'a', text: 'hi' }], ['a', 'x'])).toBe('hi');
  });

  it('percentOf redondea y tolera total 0', () => {
    expect(percentOf(7, 10)).toBe(70);
    expect(percentOf(2, 3)).toBe(67);
    expect(percentOf(0, 0)).toBe(0);
  });
});
