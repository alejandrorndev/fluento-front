import type { PlacementAttemptDto, PlacementItemDto, PlacementResultDto } from './api';
import {
  cooldownDate,
  currentItem,
  percentOf,
  placementReducer,
  progressOf,
  stateFromAttempt,
} from './placement-state';

const item = (id: string): PlacementItemDto => ({
  id,
  skill: 'grammar',
  prompt: `${id} ___`,
  passage: null,
  audioText: null,
  options: [{ optionId: `${id}-a`, text: 'a' }],
});

const attempt = (overrides: Partial<PlacementAttemptDto> = {}): PlacementAttemptDto => ({
  id: 'att',
  status: 'stage1',
  stage: 1,
  listeningIncluded: true,
  items: [item('a'), item('b'), item('c')],
  answeredItemIds: [],
  answeredCount: 0,
  totalItems: 6,
  readyToFinish: false,
  startedAt: '2026-12-16T10:00:00.000Z',
  finishedAt: null,
  result: null,
  applied: null,
  ...overrides,
});

const result: PlacementResultDto = {
  level: 'B2',
  label: 'B2 o superior',
  capped: true,
  perLevel: [],
  perSkill: [],
  listeningIncluded: true,
  currentLevel: 'B1',
  suggestion: 'raise',
};

/** Un intento terminado, como lo devuelve el back: sin etapa ni ítems y con su resultado. */
const finishedAttempt = (overrides: Partial<PlacementAttemptDto> = {}) =>
  attempt({
    status: 'finished',
    stage: null,
    items: [],
    answeredCount: 6,
    finishedAt: '2026-12-16T10:12:00.000Z',
    result,
    ...overrides,
  });

describe('estado del examen de nivel', () => {
  it('empieza en la primera pregunta sin responder', () => {
    expect(stateFromAttempt(attempt())).toMatchObject({ index: 0, phase: 'question' });
    const resumed = stateFromAttempt(attempt({ answeredItemIds: ['a', 'zzz'] }));
    expect(resumed).toMatchObject({ index: 1, phase: 'question', answered: ['a'] });
    expect(currentItem(resumed)?.id).toBe('b');
  });

  it('con todo respondido pide el resultado; con resultado, lo muestra', () => {
    expect(stateFromAttempt(attempt({ answeredItemIds: ['a', 'b', 'c'] })).phase).toBe('finishing');
    expect(stateFromAttempt(finishedAttempt())).toMatchObject({
      phase: 'result',
      result,
      stage: 2,
      applied: null,
    });
    expect(stateFromAttempt(finishedAttempt({ applied: 'declined' })).applied).toBe('declined');
  });

  it('"readyToFinish" del servidor pide el resultado aunque falten ítems en pantalla', () => {
    expect(stateFromAttempt(attempt({ stage: 2, readyToFinish: true })).phase).toBe('finishing');
  });

  it('avanza al responder e ignora una respuesta repetida', () => {
    let state = stateFromAttempt(attempt());
    state = placementReducer(state, { type: 'answered', itemId: 'a', response: null });
    expect(state).toMatchObject({ index: 1, answered: ['a'] });
    expect(placementReducer(state, { type: 'answered', itemId: 'a', response: null })).toBe(state);
  });

  it('al terminar la etapa 1 pasa a la transición con los ítems de la etapa 2', () => {
    let state = stateFromAttempt(attempt({ answeredItemIds: ['a', 'b'] }));
    state = placementReducer(state, {
      type: 'answered',
      itemId: 'c',
      response: {
        stage: 2,
        items: [item('x'), item('y')],
        answeredCount: 3,
        totalItems: 5,
        readyToFinish: false,
      },
    });
    expect(state).toMatchObject({ stage: 2, index: 0, answered: [], phase: 'transition' });
    // En la transición no se responde.
    expect(placementReducer(state, { type: 'answered', itemId: 'x', response: null })).toBe(state);
    state = placementReducer(state, { type: 'continued' });
    expect(state.phase).toBe('question');
    expect(currentItem(state)?.id).toBe('x');
  });

  it('la última respuesta de la etapa 2 pide el resultado y luego lo guarda', () => {
    let state = stateFromAttempt(attempt({ stage: 2, answeredItemIds: ['a', 'b'] }));
    state = placementReducer(state, { type: 'answered', itemId: 'c', response: null });
    expect(state.phase).toBe('finishing');
    // `finish` devuelve solo el resultado (no el intento).
    state = placementReducer(state, { type: 'finished', result });
    expect(state).toMatchObject({ phase: 'result', result });
  });

  it('"loaded" reemplaza el estado con el del servidor', () => {
    const state = stateFromAttempt(attempt());
    expect(
      placementReducer(state, { type: 'loaded', attempt: attempt({ answeredItemIds: ['a'] }) })
        .index,
    ).toBe(1);
  });

  it('describe el progreso', () => {
    const state = stateFromAttempt(attempt({ stage: 2, answeredItemIds: ['a'] }));
    expect(progressOf(state)).toEqual({
      number: 2,
      total: 3,
      stage: 2,
      label: 'Pregunta 2 de 3 · Etapa 2 de 2',
      percent: 33,
    });
  });

  it('textos y cálculos auxiliares', () => {
    expect(percentOf(2, 3)).toBe(67);
    expect(percentOf(0, 0)).toBe(0);
    const now = new Date('2026-12-16T12:00:00Z');
    expect(cooldownDate(null, now)).toBeNull();
    expect(cooldownDate('2026-12-15T00:00:00Z', now)).toBeNull();
    expect(cooldownDate('basura', now)).toBeNull();
    expect(cooldownDate('2026-12-23T12:00:00Z', now)?.toISOString()).toBe(
      '2026-12-23T12:00:00.000Z',
    );
  });
});
