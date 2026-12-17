import {
  CAN_DO,
  CEFR_ORDER,
  CHOOSABLE_LEVELS,
  isChoosableLevel,
  isLowerLevel,
  levelSourceLabel,
  lowerLevelPauseText,
  pausedFromLevel,
} from './levels';

describe('descriptores "Puedo…"', () => {
  it('cada nivel del MCER tiene descriptores que empiezan por "Puedo"', () => {
    for (const level of CEFR_ORDER) {
      expect(CAN_DO[level].length).toBeGreaterThan(0);
      for (const line of CAN_DO[level]) expect(line).toMatch(/^Puedo /);
    }
  });

  it('las tarjetas elegibles (A1–B2) usan el primer descriptor de su nivel', () => {
    expect(CHOOSABLE_LEVELS.map((info) => info.level)).toEqual(['A1', 'A2', 'B1', 'B2']);
    for (const info of CHOOSABLE_LEVELS) expect(info.description).toBe(CAN_DO[info.level][0]);
  });

  it('isChoosableLevel solo acepta A1–B2', () => {
    expect(isChoosableLevel('B2')).toBe(true);
    expect(isChoosableLevel('C1')).toBe(false);
  });

  it('isLowerLevel compara por el orden del MCER', () => {
    expect(isLowerLevel('A2', 'B1')).toBe(true);
    expect(isLowerLevel('B2', 'B1')).toBe(false);
    expect(isLowerLevel('B1', 'B1')).toBe(false);
  });
});

describe('levelSourceLabel', () => {
  // Mediodía local: el día no cambia por la zona horaria.
  const date = new Date(2026, 11, 16, 12).toISOString();

  it('sin origen o por defecto', () => {
    expect(levelSourceLabel(null, null)).toBe('Nivel por defecto');
    expect(levelSourceLabel(undefined, date)).toBe('Nivel por defecto');
    expect(levelSourceLabel('default', date)).toBe('Nivel por defecto');
  });

  it('elegido por el usuario', () => {
    expect(levelSourceLabel('manual', date)).toBe('Elegido por ti el 16 dic');
    expect(levelSourceLabel('manual', null)).toBe('Elegido por ti');
  });

  it('según el examen', () => {
    expect(levelSourceLabel('placement', date)).toBe('Según tu examen del 16 dic');
    expect(levelSourceLabel('placement', 'no es fecha')).toBe('Según tu examen');
  });
});

describe('palabras en pausa al bajar de nivel', () => {
  it('pausan las empezadas 2 o más niveles por encima del nuevo nivel', () => {
    expect(pausedFromLevel('A1')).toBe('B1');
    expect(pausedFromLevel('A2')).toBe('B2');
    expect(pausedFromLevel('B1')).toBe('C1');
    expect(pausedFromLevel('C1')).toBeNull();
  });

  it('el aviso dice desde qué nivel, que el siguiente sigue en repaso y que no se pierden', () => {
    expect(lowerLevelPauseText('A2')).toBe(
      'Las palabras que empezaste de B2 en adelante quedarán en pausa (las del nivel siguiente siguen en tu repaso). No se pierden: vuelven al subir de nivel.',
    );
    expect(lowerLevelPauseText('C2')).toMatch(/^Las palabras que empezaste de 2 o más niveles/);
  });
});
