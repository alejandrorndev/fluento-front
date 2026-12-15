import { passwordStrength } from './password-strength';

describe('passwordStrength', () => {
  it.each([
    ['', 'empty'],
    ['abc1234', 'short'],
    ['abcdefgh', 'weak'],
    ['abcdefg1', 'medium'],
    ['Abcdefg1!', 'strong'],
    ['una frase larga1', 'strong'],
  ])('%j es %s', (password, expected) => {
    expect(passwordStrength(password)).toBe(expected);
  });
});
