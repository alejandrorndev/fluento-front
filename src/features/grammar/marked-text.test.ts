import { parseMarkedText, splitAtBlank, stripMarkers } from './marked-text';

describe('parseMarkedText', () => {
  it('resalta la parte entre llaves y quita las llaves', () => {
    expect(parseMarkedText('She {{is}} a developer.')).toEqual([
      { text: 'She ', highlighted: false },
      { text: 'is', highlighted: true },
      { text: ' a developer.', highlighted: false },
    ]);
  });

  it('admite la marca al principio, varias palabras y varias marcas', () => {
    expect(parseMarkedText('{{Are}} you {{is not}}')).toEqual([
      { text: 'Are', highlighted: true },
      { text: ' you ', highlighted: false },
      { text: 'is not', highlighted: true },
    ]);
  });

  it('sin marcas devuelve la frase entera', () => {
    expect(parseMarkedText('Hello.')).toEqual([{ text: 'Hello.', highlighted: false }]);
  });

  it('stripMarkers deja el texto plano', () => {
    expect(stripMarkers('I {{am}} 28.')).toBe('I am 28.');
  });
});

describe('splitAtBlank', () => {
  it('parte la frase en el hueco', () => {
    expect(splitAtBlank('They ___ at the office.')).toEqual(['They ', ' at the office.']);
    expect(splitAtBlank('___ the meeting at 3?')).toEqual(['', ' the meeting at 3?']);
  });

  it('sin hueco devuelve la frase entera', () => {
    expect(splitAtBlank('No blank')).toEqual(['No blank', '']);
  });
});
