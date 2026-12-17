import { ApiError } from '@/shared/api/api-error';
import {
  CONTENT_LEVEL_LOCKED,
  contentLockedLevel,
  isContentLevelLocked,
  unlockLevelFor,
  unlockText,
} from './level';

describe('CONTENT_LEVEL_LOCKED', () => {
  it('reconoce el error y lee el nivel con el que se desbloquea', () => {
    const error = new ApiError(403, CONTENT_LEVEL_LOCKED, 'Bloqueado.', { requiredLevel: 'B1' });

    expect(isContentLevelLocked(error)).toBe(true);
    expect(contentLockedLevel(error)).toBe('B1');
  });

  it('sin nivel válido o con otro error devuelve null', () => {
    expect(
      contentLockedLevel(new ApiError(403, CONTENT_LEVEL_LOCKED, 'x', { requiredLevel: 'Z9' })),
    ).toBeNull();
    expect(contentLockedLevel(new ApiError(403, CONTENT_LEVEL_LOCKED, 'x'))).toBeNull();
    expect(isContentLevelLocked(new ApiError(403, 'GRAMMAR_LESSON_LOCKED', 'x'))).toBe(false);
    expect(contentLockedLevel(null)).toBeNull();
  });
});

describe('nivel con el que se desbloquea un contenido', () => {
  it('es el anterior al del contenido (el mismo que `requiredLevel` del back)', () => {
    expect(unlockLevelFor('B2')).toBe('B1');
    expect(unlockLevelFor('B1')).toBe('A2');
    expect(unlockLevelFor('A2')).toBe('A1');
    expect(unlockLevelFor('A1')).toBeNull();
    expect(unlockLevelFor('Z9')).toBeNull();
  });

  it('el texto es el mismo en lista y detalle; sin nivel, genérico', () => {
    expect(unlockText(unlockLevelFor('B2'))).toBe('Se desbloquea al llegar a B1');
    expect(unlockText('B1', { lowercase: true })).toBe('se desbloquea al llegar a B1');
    expect(unlockText(null)).toBe('Todavía está bloqueado');
  });
});
