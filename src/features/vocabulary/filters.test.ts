import { filtersToParams, parseFilters } from './filters';

const parse = (search: string) => parseFilters(new URLSearchParams(search));
const defaults = { topic: null, level: null, box: null, mine: false, page: 1 };

describe('filtros de "Mi vocabulario"', () => {
  it('lee tema, nivel, estado, "Mis palabras" y página de la URL', () => {
    expect(parse('?topic=meetings&level=B1&box=2&page=3')).toEqual({
      topic: 'meetings',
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
      filtersToParams({ topic: 'travel', level: 'A2', box: '5', mine: true, page: 2 }).toString(),
    ).toBe('topic=travel&level=A2&box=5&mine=true&page=2');
  });
});
