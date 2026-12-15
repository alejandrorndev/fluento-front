import { earnedLabel } from './labels';

describe('earnedLabel', () => {
  it('dice los puntos de una respuesta como ya ganados (corte 5.1)', () => {
    expect(earnedLabel(5)).toBe('+5 puntos ganados');
    expect(earnedLabel(1)).toBe('+1 punto ganado');
    expect(earnedLabel(0)).toBe('Sin puntos');
  });
});
