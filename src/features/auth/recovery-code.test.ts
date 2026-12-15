import { ApiError } from '@/shared/api/api-error';
import {
  DEFAULT_RETRY_MINUTES,
  normalizeRecoveryCode,
  retryAfterMinutes,
  tooManyAttemptsMessage,
} from './recovery-code';

describe('normalizeRecoveryCode', () => {
  it.each([
    ['luna-tigre-sol-4721', 'luna-tigre-sol-4721'],
    ['  Luna Tigre Sol 4721  ', 'luna-tigre-sol-4721'],
    ['LUNA__tigre--SOL--4721', 'luna-tigre-sol-4721'],
    ['lúna - tígre - sol - 4721', 'luna-tigre-sol-4721'],
    ['luna.tigre,sol/4721', 'luna-tigre-sol-4721'],
    ['luna tigre sol 47 21', 'luna-tigre-sol-4721'],
    ['-luna-tigre-sol-4721-', 'luna-tigre-sol-4721'],
    // Forma rara: se normaliza igual y decide el back.
    ['luna tigre 47', 'luna-tigre-47'],
    ['   ', ''],
  ])('%j → %j', (input, expected) => {
    expect(normalizeRecoveryCode(input)).toBe(expected);
  });
});

describe('retryAfterMinutes', () => {
  const tooMany = () => new ApiError(429, 'TOO_MANY_ATTEMPTS', 'Demasiados intentos.');

  it('usa la ventana del back si el error no trae Retry-After', () => {
    expect(retryAfterMinutes(tooMany())).toBe(DEFAULT_RETRY_MINUTES);
  });

  it('redondea hacia arriba los segundos de retryAfterSeconds', () => {
    const error = Object.assign(tooMany(), { retryAfterSeconds: 61 });
    expect(retryAfterMinutes(error)).toBe(2);
    expect(tooManyAttemptsMessage(error)).toBe('Demasiados intentos, espera 2 minutos');
  });

  it('usa el singular con un minuto', () => {
    const error = Object.assign(tooMany(), { retryAfterSeconds: 30 });
    expect(tooManyAttemptsMessage(error)).toBe('Demasiados intentos, espera 1 minuto');
  });
});
