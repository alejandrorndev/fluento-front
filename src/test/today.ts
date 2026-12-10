/** "Hoy" en las pruebas que dependen de la fecha: jueves 10 de diciembre de 2026, al mediodía local. */
export const FIXTURE_NOW = new Date(2026, 11, 10, 12, 0, 0);

/**
 * Fija solo la fecha (`Date`); los temporizadores siguen siendo reales para que MSW,
 * Testing Library y user-event funcionen igual. Se deshace con `jest.useRealTimers()`.
 */
export function freezeToday(now: Date = FIXTURE_NOW) {
  jest.useFakeTimers({
    now,
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });
}
