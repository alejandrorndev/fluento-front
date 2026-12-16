import { env } from '@/shared/config/env';
import type { SoundDesign, SoundName, SoundPackId } from './types';

/**
 * Ajustes locales del laboratorio de sonidos (`/dev/sonidos`). Solo tienen efecto en desarrollo:
 * en producción no se leen ni se escriben nunca.
 */
export const SOUND_LAB_KEY = 'fluento.sound.lab';

type LabOverrides = Partial<Record<SoundPackId, Partial<Record<SoundName, SoundDesign>>>>;

const listeners = new Set<() => void>();

function isDesign(value: unknown): value is SoundDesign {
  if (typeof value !== 'object' || value === null) return false;
  const design = value as Partial<SoundDesign>;
  return (
    typeof design.instrument === 'object' &&
    design.instrument !== null &&
    Array.isArray(design.notes) &&
    typeof design.gain === 'number' &&
    typeof design.reverb === 'number'
  );
}

function readAll(): LabOverrides {
  try {
    const raw = window.localStorage.getItem(SOUND_LAB_KEY);
    const value: unknown = raw ? JSON.parse(raw) : null;
    return typeof value === 'object' && value !== null ? value : {};
  } catch {
    return {};
  }
}

/** El ajuste local de un sonido del paquete, o `null` (siempre `null` fuera de desarrollo). */
export function getLabOverride(pack: SoundPackId, name: SoundName): SoundDesign | null {
  if (!env.isDev) return null;
  const design = readAll()[pack]?.[name];
  return isDesign(design) ? design : null;
}

/** Guarda (o con `null` quita) el ajuste local de un sonido. No hace nada fuera de desarrollo. */
export function setLabOverride(
  pack: SoundPackId,
  name: SoundName,
  design: SoundDesign | null,
): void {
  if (!env.isDev) return;
  const all = readAll();
  const sounds = { ...all[pack] };
  if (design) sounds[name] = design;
  else delete sounds[name];
  if (Object.keys(sounds).length > 0) all[pack] = sounds;
  else delete all[pack];
  try {
    if (Object.keys(all).length > 0)
      window.localStorage.setItem(SOUND_LAB_KEY, JSON.stringify(all));
    else window.localStorage.removeItem(SOUND_LAB_KEY);
  } catch {
    // Sin localStorage el laboratorio sigue funcionando, solo que sin guardar.
  }
  listeners.forEach((listener) => listener());
}

/** Avisa cuando cambia algún ajuste local (para el indicador del laboratorio). */
export function subscribeLabOverrides(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
