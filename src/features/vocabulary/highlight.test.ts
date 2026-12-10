import { highlightTerm } from './highlight';

const marked = (sentence: string, term: string) =>
  highlightTerm(sentence, term)
    .map((segment) => (segment.highlighted ? `[${segment.text}]` : segment.text))
    .join('');

describe('highlightTerm', () => {
  it('resalta el término sin distinguir mayúsculas', () => {
    expect(marked('We had to postpone the meeting.', 'postpone')).toBe(
      'We had to [postpone] the meeting.',
    );
    expect(marked('Postpone it, please.', 'postpone')).toBe('[Postpone] it, please.');
  });

  it('resalta todas las apariciones', () => {
    expect(marked('Plan the plan.', 'plan')).toBe('[Plan] the [plan].');
  });

  it('resalta expresiones de varias palabras', () => {
    expect(marked('I wake up early.', 'wake up')).toBe('I [wake up] early.');
  });

  it('incluye las terminaciones regulares', () => {
    expect(marked('They postponed two meetings.', 'meeting')).toBe(
      'They postponed two [meetings].',
    );
    expect(marked('They postponed it.', 'postpone')).toBe('They [postponed] it.');
  });

  it('no resalta el término dentro de otra palabra', () => {
    expect(marked('That is a good idea.', 'go')).toBe('That is a good idea.');
    expect(marked('An agenda item.', 'gen')).toBe('An agenda item.');
  });

  it('trata los caracteres especiales del término como texto', () => {
    expect(marked('Use C++ (or not).', 'C++')).toBe('Use [C++] (or not).');
  });

  it('devuelve la frase entera sin resaltar si el término no aparece', () => {
    expect(highlightTerm('Nothing here.', 'absent')).toEqual([
      { text: 'Nothing here.', highlighted: false },
    ]);
  });
});
