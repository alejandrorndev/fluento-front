import { QUALITY_THRESHOLDS, scorePronunciation } from '@/shared/speech/score';
import type { DialogueChoiceDto } from './api';

/**
 * La opción con mayor puntaje para lo dicho, si llega a `good` (0.6); en empate, la primera.
 * Usa el mismo algoritmo que el back en Pronunciar.
 */
export function matchSpokenChoice(
  choices: DialogueChoiceDto[],
  alternatives: string[],
): DialogueChoiceDto | null {
  let best: { choice: DialogueChoiceDto; score: number } | null = null;
  for (const choice of choices) {
    const { score } = scorePronunciation(choice.textEn, alternatives);
    if (score >= QUALITY_THRESHOLDS.good && (!best || score > best.score)) {
      best = { choice, score };
    }
  }
  return best?.choice ?? null;
}
