import { answerFor, serverSession } from '@/test/fixtures/listening';
import type { ListeningSessionDto } from './api';
import {
  answeredCount,
  currentItem,
  isLastPending,
  mistakesCount,
  pointsLabel,
  pointsSoFar,
} from './session-state';

const session = (answeredFirst: boolean): ListeningSessionDto => {
  const { items, ...rest } = serverSession();
  return {
    ...rest,
    items: items.map((item, index) => ({
      itemId: item.id,
      type: item.type,
      audioText: item.audioText,
      options: item.options ?? [],
      answer: answeredFirst && index === 0 ? answerFor(item, { optionId: 'opt-c' }) : null,
    })),
    answeredCount: answeredFirst ? 1 : 0,
    correctCount: answeredFirst ? 1 : 0,
    skippedCount: 0,
    total: items.length,
  };
};

describe('session-state', () => {
  it('el ítem actual es el primero sin responder', () => {
    expect(currentItem(session(false))?.itemId).toBe('item-1');
    expect(currentItem(session(true))?.itemId).toBe('item-2');
  });

  it('cuenta respondidos y puntos', () => {
    expect(answeredCount(session(true))).toBe(1);
    expect(pointsSoFar(session(true))).toBe(5);
    expect(pointsSoFar(session(false))).toBe(0);
  });

  it('sabe si un ítem es el último pendiente', () => {
    expect(isLastPending(session(true), 'item-2')).toBe(true);
    expect(isLastPending(session(false), 'item-1')).toBe(false);
  });

  it('"No lo entendí" (skipped) no cuenta como fallo; un dictado mal escrito sí', () => {
    const base = session(false);
    const [choose, dictation] = serverSession().items;
    const withDictation = (text: string): ListeningSessionDto => ({
      ...base,
      items: base.items.map((item, index) =>
        index === 1
          ? { ...item, answer: answerFor(dictation, { text }) }
          : { ...item, answer: answerFor(choose, { optionId: 'opt-a' }) },
      ),
    });
    expect(mistakesCount(withDictation(''))).toBe(1);
    expect(mistakesCount(withDictation('nope'))).toBe(2);
  });

  it('pluraliza los puntos', () => {
    expect(pointsLabel(1)).toBe('1 punto');
    expect(pointsLabel(8)).toBe('8 puntos');
  });
});
