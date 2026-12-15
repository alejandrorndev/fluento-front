import { exampleSentence, parseStoryParagraph, stripGlossary } from './glossary-text';

describe('marcadores del glosario de las historias', () => {
  it('separa el texto y las palabras con su traducción y su tipo', () => {
    expect(parseStoryParagraph('Ana {{gets on|sube a|phrase}} the {{train|tren|noun}}.')).toEqual([
      { kind: 'text', text: 'Ana ' },
      { kind: 'term', term: 'gets on', meaningEs: 'sube a', partOfSpeech: 'phrase' },
      { kind: 'text', text: ' the ' },
      { kind: 'term', term: 'train', meaningEs: 'tren', partOfSpeech: 'noun' },
      { kind: 'text', text: '.' },
    ]);
  });

  it('sin marcadores devuelve el párrafo entero', () => {
    expect(parseStoryParagraph('She runs back.')).toEqual([
      { kind: 'text', text: 'She runs back.' },
    ]);
  });

  it('un tipo desconocido deja solo la palabra, sin llaves', () => {
    expect(parseStoryParagraph('A {{big|grande|weird}} day')).toEqual([
      { kind: 'text', text: 'A big day' },
    ]);
  });

  it('las marcas de Gramática ({{x}}) no son del glosario', () => {
    expect(parseStoryParagraph('I {{am}} here')).toEqual([{ kind: 'text', text: 'I {{am}} here' }]);
  });

  it('stripGlossary deja el texto plano', () => {
    expect(stripGlossary('She {{left|dejó|verb}} it on the {{train|tren|noun}}!')).toBe(
      'She left it on the train!',
    );
  });

  it('exampleSentence toma la frase de la palabra, sin marcadores', () => {
    const paragraph =
      'She opens her bag to check her {{slides|diapositivas|noun}}... but her laptop isn’t there. She {{left|dejó|verb}} it on the {{train|tren|noun}}!';
    expect(exampleSentence(paragraph, 'left')).toBe('She left it on the train!');
    expect(exampleSentence(paragraph, 'slides')).toBe('She opens her bag to check her slides...');
    expect(exampleSentence(paragraph, 'missing')).toBeNull();
  });

  it('exampleSentence descarta las frases de más de 300 caracteres', () => {
    const long = `${'very '.repeat(70)}{{long|largo|adjective}} sentence.`;
    expect(exampleSentence(long, 'long')).toBeNull();
  });
});
