import { useCallback, useSyncExternalStore } from 'react';
import { DEFAULT_SOUND_PACK } from './packs';
import type { SoundPackId } from './types';

/** Preferencias de sonidos del juego. Solo viven en este navegador (localStorage). */
export const SOUND_PREFERENCES_KEY = 'fluento.sound';

/** Paquetes que se pueden elegir (un valor guardado que no esté aquí vuelve al de por defecto). */
export const SOUND_PACK_IDS: readonly SoundPackId[] = ['zen', 'clasico'];

export type SoundPreferences = {
  enabled: boolean;
  /** Volumen general, de 0 a 1. */
  volume: number;
  /** Paquete de sonidos elegido. */
  pack: SoundPackId;
};

export const DEFAULT_SOUND_PREFERENCES: SoundPreferences = {
  enabled: true,
  volume: 0.6,
  pack: DEFAULT_SOUND_PACK,
};

/** Acota el volumen a 0..1; lo que no sea un número vuelve al valor por defecto. */
export function clampVolume(value: unknown): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return DEFAULT_SOUND_PREFERENCES.volume;
  return Math.min(1, Math.max(0, value));
}

/** Un id de paquete conocido; cualquier otra cosa vuelve al de por defecto. */
export function normalizePack(value: unknown): SoundPackId {
  return SOUND_PACK_IDS.find((id) => id === value) ?? DEFAULT_SOUND_PREFERENCES.pack;
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(SOUND_PREFERENCES_KEY);
  } catch {
    return null;
  }
}

/** Valida campo por campo: lo que no sirva vuelve a su valor por defecto. */
function parse(raw: string | null): SoundPreferences {
  if (!raw) return DEFAULT_SOUND_PREFERENCES;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return DEFAULT_SOUND_PREFERENCES;
  }
  if (typeof value !== 'object' || value === null) return DEFAULT_SOUND_PREFERENCES;
  const data = value as Record<string, unknown>;
  return {
    enabled: typeof data.enabled === 'boolean' ? data.enabled : DEFAULT_SOUND_PREFERENCES.enabled,
    volume: clampVolume(data.volume),
    pack: normalizePack(data.pack),
  };
}

let cache: { raw: string | null; preferences: SoundPreferences } | null = null;
const listeners = new Set<() => void>();

export function readSoundPreferences(): SoundPreferences {
  const raw = readRaw();
  if (cache?.raw !== raw) cache = { raw, preferences: parse(raw) };
  return cache.preferences;
}

/** Guarda un cambio parcial (volumen acotado, paquete validado) y avisa a los suscritos. */
export function writeSoundPreferences(patch: Partial<SoundPreferences>): SoundPreferences {
  const merged = { ...readSoundPreferences(), ...patch };
  const next: SoundPreferences = {
    enabled: merged.enabled,
    volume: clampVolume(merged.volume),
    pack: normalizePack(merged.pack),
  };
  try {
    window.localStorage.setItem(SOUND_PREFERENCES_KEY, JSON.stringify(next));
  } catch {
    // Sin localStorage (modo privado estricto): el cambio dura solo esta visita.
    cache = { raw: readRaw(), preferences: next };
  }
  listeners.forEach((listener) => listener());
  return next;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Cambios hechos en otra pestaña.
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SOUND_PREFERENCES_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Preferencias reactivas: al cambiar se actualizan todos los componentes que las usan. */
export function useSoundPreferences(): {
  enabled: boolean;
  volume: number;
  pack: SoundPackId;
  setEnabled: (value: boolean) => void;
  setVolume: (value: number) => void;
  setPack: (value: SoundPackId) => void;
} {
  const preferences = useSyncExternalStore(
    subscribe,
    readSoundPreferences,
    () => DEFAULT_SOUND_PREFERENCES,
  );
  const setEnabled = useCallback((enabled: boolean) => {
    writeSoundPreferences({ enabled });
  }, []);
  const setVolume = useCallback((volume: number) => {
    writeSoundPreferences({ volume });
  }, []);
  const setPack = useCallback((pack: SoundPackId) => {
    writeSoundPreferences({ pack });
  }, []);
  return {
    enabled: preferences.enabled,
    volume: preferences.volume,
    pack: preferences.pack,
    setEnabled,
    setVolume,
    setPack,
  };
}
