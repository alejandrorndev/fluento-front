import type { GrammarLessonDto } from './api';
import { grammarTipFor } from './grammar-tip';

const lesson = (overrides: Partial<GrammarLessonDto>): GrammarLessonDto => ({
  slug: 'verb-to-be',
  order: 1,
  title: 'El verbo to be',
  cefrLevel: 'A1',
  summaryEs: 'Resumen.',
  status: 'available',
  levelState: 'available',
  review: false,
  bestScore: null,
  total: 10,
  openAttemptId: null,
  explanationEs: ['Regla corta.', 'Otra.'],
  table: null,
  examples: [
    { en: 'She {{is}} here.', es: 'Ella está aquí.' },
    { en: 'They {{are}} here.', es: 'Están aquí.' },
  ],
  ...overrides,
});

describe('grammarTipFor', () => {
  it('usa el primer párrafo y un ejemplo que cambia con el ejercicio', () => {
    expect(grammarTipFor(lesson({}), 0)).toEqual({
      rule: 'Regla corta.',
      example: { en: 'She {{is}} here.', es: 'Ella está aquí.' },
    });
    expect(grammarTipFor(lesson({}), 3)?.example?.es).toBe('Están aquí.');
  });

  it('si el primer párrafo es largo usa el más corto', () => {
    const long = 'x'.repeat(300);
    expect(
      grammarTipFor(lesson({ explanationEs: [long, 'Media frase aquí.', 'Corta.'] }), 0)?.rule,
    ).toBe('Corta.');
  });

  it('sin regla ni ejemplos no hay pista', () => {
    expect(grammarTipFor(lesson({ explanationEs: [], examples: [] }), 0)).toBeNull();
    expect(grammarTipFor(lesson({ explanationEs: [] }), 0)?.rule).toBeNull();
  });
});
