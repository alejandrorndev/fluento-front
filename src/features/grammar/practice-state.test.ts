import type { GrammarExerciseDto } from './api';
import { percentOf, sentenceFrom, toSubmitBody } from './practice-state';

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
  it('arma el cuerpo del envío en el orden de los ejercicios', () => {
    expect(
      toSubmitBody(exercises, { e2: { wordIds: ['w2', 'w3', 'w1'] }, e1: { optionId: 'o1' } }),
    ).toEqual({
      answers: [
        { exerciseId: 'e1', optionId: 'o1' },
        { exerciseId: 'e2', wordIds: ['w2', 'w3', 'w1'] },
      ],
    });
  });

  it('omite los ejercicios sin respuesta', () => {
    expect(toSubmitBody(exercises, { e1: { optionId: 'o2' } }).answers).toHaveLength(1);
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
