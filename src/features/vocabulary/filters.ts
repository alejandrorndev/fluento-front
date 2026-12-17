import { useCallback } from 'react';
import { useSearchParams } from 'react-router';
import type { BoxFilter, CefrLevel, WordScope } from './api';

/** Niveles que ofrece el contenido actual (spec 3.4 y ajuste de nivel, N5). */
export const LEVEL_OPTIONS = ['A1', 'A2', 'B1', 'B2'] as const satisfies readonly CefrLevel[];
export type LevelOption = (typeof LEVEL_OPTIONS)[number];

/** Estados del filtro "Estado", en orden: nuevas, cajas 1–4 y dominadas (caja 5). */
export const BOX_OPTIONS = ['new', '1', '2', '3', '4', '5'] as const satisfies readonly BoxFilter[];

/** Alcance, en orden: hasta mi nivel de inglés (por defecto), todas y en pausa. */
export const SCOPE_OPTIONS = ['mine', 'all', 'paused'] as const satisfies readonly WordScope[];
export const DEFAULT_SCOPE: WordScope = 'mine';

export const PAGE_SIZE = 20;

/**
 * Filtros de "Mi vocabulario". Viven en la URL:
 * `?topic=<slug>&level=B1&box=2&mine=true&scope=all&page=2`.
 * `mine`: solo las palabras propias; excluye el filtro de tema (`GET /my-words` no lo tiene).
 * `scope`: alcance según el nivel de inglés; `mine` (por defecto) no se escribe en la URL.
 */
export type VocabularyFilters = {
  topic: string | null;
  scope: WordScope;
  level: LevelOption | null;
  box: BoxFilter | null;
  mine: boolean;
  page: number;
};

function isLevelOption(value: string | null): value is LevelOption {
  return (LEVEL_OPTIONS as readonly string[]).includes(value ?? '');
}

function isScope(value: string | null): value is WordScope {
  return (SCOPE_OPTIONS as readonly string[]).includes(value ?? '');
}

function isBoxFilter(value: string | null): value is BoxFilter {
  return (BOX_OPTIONS as readonly string[]).includes(value ?? '');
}

/** Lee los filtros de la URL. Los valores inválidos se ignoran. */
export function parseFilters(params: URLSearchParams): VocabularyFilters {
  const mine = params.get('mine') === 'true';
  const topic = mine ? null : params.get('topic')?.trim() || null;
  const level = params.get('level');
  const box = params.get('box');
  const scope = params.get('scope');
  const page = Number(params.get('page'));
  return {
    topic,
    scope: isScope(scope) ? scope : DEFAULT_SCOPE,
    level: isLevelOption(level) ? level : null,
    box: isBoxFilter(box) ? box : null,
    mine,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

/** Escribe los filtros en la URL, omitiendo los valores por defecto. */
export function filtersToParams({
  topic,
  scope,
  level,
  box,
  mine,
  page,
}: VocabularyFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (topic) params.set('topic', topic);
  if (scope !== DEFAULT_SCOPE) params.set('scope', scope);
  if (level) params.set('level', level);
  if (box) params.set('box', box);
  if (mine) params.set('mine', 'true');
  if (page > 1) params.set('page', String(page));
  return params;
}

export function useVocabularyFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = parseFilters(searchParams);

  const update = useCallback(
    (change: Partial<VocabularyFilters>) => {
      setSearchParams((current) => {
        const previous = parseFilters(current);
        // Cambiar un filtro vuelve a la primera página.
        const next = { ...previous, page: 1, ...change };
        return filtersToParams(next);
      });
    },
    [setSearchParams],
  );

  return {
    filters,
    // Tema y "Mis palabras" se excluyen: elegir uno quita el otro.
    setTopic: useCallback((topic: string | null) => update({ topic, mine: false }), [update]),
    setScope: useCallback((scope: WordScope) => update({ scope }), [update]),
    setLevel: useCallback((level: LevelOption | null) => update({ level }), [update]),
    setBox: useCallback((box: BoxFilter | null) => update({ box }), [update]),
    setMine: useCallback(
      (mine: boolean) => update(mine ? { mine, topic: null } : { mine }),
      [update],
    ),
    setPage: useCallback((page: number) => update({ page }), [update]),
    clearFilters: useCallback(() => setSearchParams(new URLSearchParams()), [setSearchParams]),
  };
}
