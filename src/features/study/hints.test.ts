import {
  dictationHintText,
  firstLetterOf,
  SESSION_MISTAKES_BEFORE_TIP,
  tipsUnlocked,
  writeHintText,
} from './hints';

describe('pistas', () => {
  it('se desbloquean con 3 fallos en la sesión', () => {
    expect(SESSION_MISTAKES_BEFORE_TIP).toBe(3);
    expect(tipsUnlocked(2)).toBe(false);
    expect(tipsUnlocked(3)).toBe(true);
    expect(tipsUnlocked(7)).toBe(true);
  });

  it('write: primera letra y largo; con varias palabras lo dice', () => {
    expect(writeHintText({ firstLetter: 'r', length: 8 })).toBe('Empieza por «r» y tiene 8 letras');
    expect(writeHintText({ firstLetter: 'a', length: 1 })).toBe('Empieza por «a» y tiene 1 letra');
    // Respuesta de una sola letra: el back no manda la primera letra para no regalarla.
    expect(writeHintText({ firstLetter: null, length: 1 })).toBe('Tiene 1 letra');
    expect(writeHintText({ firstLetter: 'g', length: 8, wordCount: 2 })).toBe(
      'Empieza por «g», son 2 palabras y tiene 8 letras',
    );
  });

  it('escucha: primera letra e iniciales, sin la puntuación', () => {
    expect(firstLetterOf('Orange')).toBe('o');
    expect(firstLetterOf('¿"Hello"?')).toBe('h');
    expect(firstLetterOf('')).toBe('');
    expect(dictationHintText('Good morning, Anna!')).toBe('Son 3 palabras: g… m… a…');
    expect(dictationHintText('Hi.')).toBe('Es 1 palabra: h…');
  });
});
