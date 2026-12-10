import { filtersToParams, parseFilters } from './filters';

const parse = (search: string) => parseFilters(new URLSearchParams(search));

describe('filtros de "Mi vocabulario"', () => {
  it('lee tema, nivel y página de la URL', () => {
    expect(parse('?topic=meetings&level=B1&page=3')).toEqual({
      topic: 'meetings',
      level: 'B1',
      page: 3,
    });
  });

  it('sin parámetros usa los valores por defecto', () => {
    expect(parse('')).toEqual({ topic: null, level: null, page: 1 });
  });

  it('ignora niveles y páginas inválidos', () => {
    expect(parse('?level=Z9&page=0')).toEqual({ topic: null, level: null, page: 1 });
    expect(parse('?level=b1&page=abc')).toEqual({ topic: null, level: null, page: 1 });
    expect(parse('?page=1.5')).toEqual({ topic: null, level: null, page: 1 });
  });

  it('escribe solo los valores distintos de los por defecto', () => {
    expect(filtersToParams({ topic: null, level: null, page: 1 }).toString()).toBe('');
    expect(filtersToParams({ topic: 'travel', level: 'A2', page: 2 }).toString()).toBe(
      'topic=travel&level=A2&page=2',
    );
  });
});
