import { filtersToParams, parseFilters } from './filters';

const parse = (search: string) => parseFilters(new URLSearchParams(search));
const defaults = {
  topic: null,
  scope: 'mine' as const,
  level: null,
  box: null,
  mine: false,
  page: 1,
};

describe('filtros de "Mi vocabulario"', () => {
  it('lee tema, nivel, estado, "Mis palabras" y página de la URL', () => {
    expect(parse('?topic=meetings&level=B1&box=2&page=3')).toEqual({
      topic: 'meetings',
      scope: 'mine',
      level: 'B1',
      box: '2',
      mine: false,
      page: 3,
    });
    expect(parse('?mine=true')).toEqual({ ...defaults, mine: true });
    // "Mis palabras" no se combina con un tema.
    expect(parse('?topic=meetings&mine=true')).toEqual({ ...defaults, mine: true });
    expect(parse('?box=new')).toEqual({ ...defaults, box: 'new' });
    expect(parse('?level=A1')).toEqual({ ...defaults, level: 'A1' });
  });

  it('sin parámetros usa los valores por defecto', () => {
    expect(parse('')).toEqual(defaults);
  });

  it('ignora niveles, estados y páginas inválidos', () => {
    expect(parse('?level=Z9&page=0')).toEqual(defaults);
    expect(parse('?level=C1')).toEqual(defaults);
    expect(parse('?level=b1&page=abc')).toEqual(defaults);
    expect(parse('?page=1.5')).toEqual(defaults);
    expect(parse('?box=6')).toEqual(defaults);
    expect(parse('?box=0')).toEqual(defaults);
    expect(parse('?box=NEW')).toEqual(defaults);
    expect(parse('?mine=1')).toEqual(defaults);
  });

  it('escribe solo los valores distintos de los por defecto', () => {
    expect(filtersToParams(defaults).toString()).toBe('');
    expect(
      filtersToParams({
        topic: 'travel',
        scope: 'all',
        level: 'A2',
        box: '5',
        mine: true,
        page: 2,
      }).toString(),
    ).toBe('topic=travel&scope=all&level=A2&box=5&mine=true&page=2');
  });

  it('el alcance es "hasta mi nivel" por defecto y lee "todos" y "en pausa"', () => {
    expect(parse('').scope).toBe('mine');
    expect(parse('?scope=all')).toEqual({ ...defaults, scope: 'all' });
    expect(parse('?scope=paused&level=B2')).toEqual({ ...defaults, scope: 'paused', level: 'B2' });
    expect(parse('?scope=mine').scope).toBe('mine');
  });

  it('un alcance inválido vuelve a "hasta mi nivel"', () => {
    expect(parse('?scope=ALL')).toEqual(defaults);
    expect(parse('?scope=otro')).toEqual(defaults);
    expect(parse('?scope=')).toEqual(defaults);
  });

  it('no escribe el alcance en la URL cuando es "hasta mi nivel"', () => {
    expect(filtersToParams({ ...defaults, scope: 'mine', level: 'B1' }).toString()).toBe(
      'level=B1',
    );
    expect(filtersToParams({ ...defaults, scope: 'paused' }).toString()).toBe('scope=paused');
  });
});
