import { useCallback } from 'react';
import { playSound, type PlayOptions, type SoundName } from './engine';

export {
  comboSemitones,
  playSound,
  previewDesign,
  suppressSounds,
  type PlayOptions,
} from './engine';
export { getLabOverride, setLabOverride, subscribeLabOverrides } from './lab-overrides';
export { DEFAULT_SOUND_PACK, getPack, SOUND_PACKS } from './packs';
export { useSoundPreferences } from './preferences';
export type {
  Instrument,
  SoundDesign,
  SoundName,
  SoundNote,
  SoundPack,
  SoundPackId,
} from './types';

/** Hook con una función estable para reproducir sonidos desde componentes. */
export function useSound(): (name: SoundName, options?: PlayOptions) => void {
  return useCallback((name: SoundName, options?: PlayOptions) => playSound(name, options), []);
}
