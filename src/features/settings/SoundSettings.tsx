import { useEffect, useId, useRef } from 'react';
import {
  playSound,
  SOUND_PACKS,
  useSoundPreferences,
  type SoundName,
  type SoundPackId,
} from '@/shared/sound';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';

/** En "Probar", la pausa entre un sonido y el siguiente. */
export const SOUND_TEST_GAP_MS = 600;

/** Lo que suena con "Probar", en este orden: acierto, fallo y fanfarria de fin de lección. */
const SOUND_TEST_SEQUENCE: readonly SoundName[] = ['correct', 'incorrect', 'complete'];

/**
 * Panel "Sonidos": encender/apagar los sonidos del juego, volumen, paquete de sonidos y "Probar".
 * Se guarda en este navegador (localStorage).
 */
export function SoundSettings() {
  const titleId = useId();
  const volumeId = useId();
  const packLabelId = useId();
  const { enabled, volume, pack, setEnabled, setVolume, setPack } = useSoundPreferences();
  const pending = useRef<ReturnType<typeof setTimeout>[]>([]);

  const cancelTest = () => {
    pending.current.forEach(clearTimeout);
    pending.current = [];
  };

  useEffect(
    () => () => {
      pending.current.forEach(clearTimeout);
    },
    [],
  );

  const test = () => {
    cancelTest();
    const [first, ...rest] = SOUND_TEST_SEQUENCE;
    playSound(first);
    pending.current = rest.map((name, index) =>
      setTimeout(() => playSound(name), SOUND_TEST_GAP_MS * (index + 1)),
    );
  };

  const choosePack = (id: SoundPackId) => {
    cancelTest();
    setPack(id);
    // La preferencia ya está guardada: el acierto suena con el paquete nuevo.
    playSound('correct');
  };

  const percent = Math.round(volume * 100);

  return (
    <Card role="region" aria-labelledby={titleId} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="text-2xl font-extrabold">
          <span aria-hidden="true">🔊 </span>Sonidos
        </h2>
        <p className="text-muted">
          Los sonidos de aciertos, fallos y logros. Se guarda solo en este navegador.
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        onClick={() => setEnabled(!enabled)}
        className="flex min-h-11 items-center justify-between gap-4 rounded-2xl text-left font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Sonidos del juego
        <span
          aria-hidden="true"
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition ${
            enabled ? 'bg-primary' : 'bg-border'
          }`}
        >
          <span
            className={`inline-block size-5 rounded-full bg-surface shadow transition ${
              enabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </span>
      </button>

      <div className="flex flex-col gap-2">
        <label
          htmlFor={volumeId}
          className="text-xs font-extrabold tracking-wide text-muted uppercase"
        >
          Volumen
        </label>
        <div className="flex items-center gap-3">
          <input
            id={volumeId}
            type="range"
            min={0}
            max={100}
            step={5}
            value={percent}
            disabled={!enabled}
            aria-valuetext={`${percent} %`}
            onChange={(event) => setVolume(Number(event.target.value) / 100)}
            className="w-full max-w-md accent-primary disabled:cursor-not-allowed disabled:opacity-50"
          />
          <span
            className="w-12 text-right font-semibold text-muted tabular-nums"
            aria-hidden="true"
          >
            {percent} %
          </span>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend
          id={packLabelId}
          className="mb-2 text-xs font-extrabold tracking-wide text-muted uppercase"
        >
          Paquete de sonidos
        </legend>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SOUND_PACKS.map((option) => {
            const checked = option.id === pack;
            return (
              <label
                key={option.id}
                className={`flex min-h-16 cursor-pointer items-start gap-3 rounded-2xl border-2 px-4 py-3 transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary hover:border-primary motion-reduce:transition-none ${
                  checked ? 'border-primary bg-primary/15' : 'border-border bg-surface'
                }`}
              >
                <input
                  type="radio"
                  name={packLabelId}
                  value={option.id}
                  checked={checked}
                  onChange={() => choosePack(option.id)}
                  className="sr-only"
                />
                <span aria-hidden="true" className="text-2xl leading-none">
                  {option.emoji}
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="font-bold">{option.name}</span>
                  <span className="text-sm text-muted">{option.description}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <Button
        variant="secondary"
        aria-label="Probar sonidos"
        disabled={!enabled}
        onClick={test}
        className="self-start"
      >
        <span aria-hidden="true">▶️</span>
        Probar
      </Button>
    </Card>
  );
}
