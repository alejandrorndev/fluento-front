import { progressFixture } from '@/test/fixtures/progress';
import type { PronunciationItemDto, PronunciationSessionDto } from './api';
import { applyAttempt, applySkip, attemptsUsed, itemPoints, resumeIndex } from './session-state';

const item = (itemId: string, patch: Partial<PronunciationItemDto> = {}): PronunciationItemDto => ({
  itemId,
  kind: 'word',
  textEn: itemId,
  textEs: null,
  attemptsLeft: 3,
  bestScore: null,
  bestQuality: null,
  bestWords: null,
  skipped: false,
  ...patch,
});

const session = (items: PronunciationItemDto[]): PronunciationSessionDto => ({
  id: 's',
  status: 'active',
  items,
});

describe('estado de la sesión de pronunciación', () => {
  it('se retoma en el primer ítem sin intentos ni salto', () => {
    expect(resumeIndex(session([item('a'), item('b')]))).toBe(0);
    expect(resumeIndex(session([item('a', { attemptsLeft: 2 }), item('b')]))).toBe(1);
    expect(
      resumeIndex(
        session([item('a', { skipped: true, attemptsLeft: 0 }), item('b', { attemptsLeft: 0 })]),
      ),
    ).toBe(2);
  });

  it('cuenta los intentos usados a partir de los que quedan', () => {
    expect(attemptsUsed(item('a', { attemptsLeft: 1 }))).toBe(2);
    expect(attemptsUsed(item('a', { skipped: true, attemptsLeft: 0 }))).toBe(0);
  });

  it('un intento peor no pisa las palabras del mejor', () => {
    const best = [{ word: 'a', matched: true }];
    const current = session([item('a', { bestScore: 1, bestWords: best, attemptsLeft: 2 })]);
    const after = applyAttempt(current, {
      itemId: 'a',
      score: 0,
      quality: 'retry',
      words: [{ word: 'a', matched: false }],
      transcript: 'b',
      attemptsLeft: 1,
      bestScore: 1,
      bestQuality: 'excellent',
      pointsAwarded: 0,
      progress: progressFixture({ pointsAwarded: 0 }),
    });
    expect(after.items[0]).toMatchObject({
      attemptsLeft: 1,
      bestWords: best,
      bestQuality: 'excellent',
    });
  });

  it('aplica el ítem saltado y calcula los puntos por calidad', () => {
    const skipped = item('a', { skipped: true, attemptsLeft: 0 });
    expect(applySkip(session([item('a')]), skipped).items[0]).toBe(skipped);
    expect(itemPoints(item('a', { bestQuality: 'excellent' }))).toBe(5);
    expect(itemPoints(item('a', { bestQuality: 'good' }))).toBe(2);
    expect(itemPoints(item('a', { bestQuality: 'retry' }))).toBe(0);
    expect(itemPoints(skipped)).toBe(0);
  });
});
