import type { SoundPack, SoundPackId } from '../types';
import { clasico } from './clasico';
import { zen } from './zen';

/** Paquete que suena si no se ha elegido otro (o si el elegido no existe). */
export const DEFAULT_SOUND_PACK: SoundPackId = 'zen';

/** Paquetes disponibles, en el orden en que se muestran en Ajustes. */
export const SOUND_PACKS: readonly SoundPack[] = [zen, clasico];

/** El paquete con ese id; si no existe, el de por defecto. */
export function getPack(id: string | null | undefined): SoundPack {
  return (
    SOUND_PACKS.find((pack) => pack.id === id) ??
    SOUND_PACKS.find((pack) => pack.id === DEFAULT_SOUND_PACK) ??
    SOUND_PACKS[0]
  );
}
