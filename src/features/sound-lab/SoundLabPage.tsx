import { useEffect, useId, useRef, useState } from 'react';
import {
  DEFAULT_SOUND_PACK,
  getLabOverride,
  getPack,
  previewDesign,
  setLabOverride,
  SOUND_PACKS,
} from '@/shared/sound';
import type { SoundDesign, SoundName, SoundPackId } from '@/shared/sound/types';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { SliderField } from './controls';
import {
  cloneDesign,
  designDuration,
  packWith,
  parseDesign,
  sameDesign,
  SOUND_LABELS,
  SOUND_NAMES,
} from './design-utils';
import { SoundEditor } from './SoundEditor';

/** Pausa entre sonidos en "Reproducir todos" (s). */
export const PLAY_ALL_GAP_S = 0.35;

type Message = { kind: 'ok' | 'error'; text: string } | null;

/** Diseño vigente de un sonido: el ajuste local si existe, si no el del paquete. */
function effectiveDesign(packId: SoundPackId, name: SoundName): SoundDesign {
  return getLabOverride(packId, name) ?? getPack(packId).sounds[name];
}

/**
 * Laboratorio de sonidos (solo en desarrollo, `/dev/sonidos`): escuchar los paquetes, ajustar cada
 * sonido con controles y guardarlo como ajuste local o copiarlo como JSON.
 */
export function SoundLabPage() {
  const packsTitleId = useId();
  const soundsTitleId = useId();
  const editorTitleId = useId();
  const pasteId = useId();

  const [packId, setPackId] = useState<SoundPackId>(() =>
    SOUND_PACKS.some((pack) => pack.id === DEFAULT_SOUND_PACK)
      ? DEFAULT_SOUND_PACK
      : SOUND_PACKS[0].id,
  );
  const [name, setName] = useState<SoundName>('correct');
  const [draft, setDraft] = useState<SoundDesign>(() => cloneDesign(effectiveDesign(packId, name)));
  const [combo, setCombo] = useState(0);
  // Se incrementa al guardar o restablecer: los ajustes viven en localStorage, fuera de React.
  const [, setOverridesVersion] = useState(0);
  const [message, setMessage] = useState<Message>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [playingAll, setPlayingAll] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const stopAll = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPlayingAll(false);
  };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const pack = getPack(packId);
  const override = getLabOverride(packId, name);
  const saved = override ?? pack.sounds[name];
  const unsaved = !sameDesign(draft, saved);
  const adjusted = new Set(SOUND_NAMES.filter((sound) => getLabOverride(packId, sound) !== null));

  const play = (design: SoundDesign, sound: SoundName = name) =>
    previewDesign(design, packId, sound === 'correct' && combo > 0 ? { combo } : undefined);

  const select = (nextPack: SoundPackId, nextName: SoundName) => {
    stopAll();
    setPackId(nextPack);
    setName(nextName);
    setDraft(cloneDesign(effectiveDesign(nextPack, nextName)));
    setMessage(null);
    setPasteError(null);
  };

  const change = (design: SoundDesign, shouldPlay: boolean) => {
    setDraft(design);
    if (shouldPlay) play(design);
  };

  const playAll = () => {
    stopAll();
    setPlayingAll(true);
    let at = 0;
    SOUND_NAMES.forEach((sound) => {
      const design = sound === name ? draft : effectiveDesign(packId, sound);
      timers.current.push(setTimeout(() => play(design, sound), at * 1000));
      at += designDuration(design) + PLAY_ALL_GAP_S;
    });
    timers.current.push(setTimeout(() => setPlayingAll(false), at * 1000));
  };

  const save = () => {
    setLabOverride(packId, name, cloneDesign(draft));
    setOverridesVersion((version) => version + 1);
    setMessage({ kind: 'ok', text: `«${SOUND_LABELS[name]}» guardado como ajuste local.` });
  };

  const reset = () => {
    setLabOverride(packId, name, null);
    setOverridesVersion((version) => version + 1);
    const original = cloneDesign(pack.sounds[name]);
    setDraft(original);
    play(original);
    setMessage({ kind: 'ok', text: `«${SOUND_LABELS[name]}» vuelve al sonido del paquete.` });
  };

  const copy = async (what: 'sound' | 'pack') => {
    const data =
      what === 'sound'
        ? draft
        : packWith(pack, {
            ...Object.fromEntries(
              [...adjusted].map((sound) => [sound, getLabOverride(packId, sound)]),
            ),
            [name]: draft,
          });
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setMessage({
        kind: 'ok',
        text:
          what === 'sound'
            ? 'JSON del sonido copiado.'
            : `JSON del paquete «${pack.name}» copiado.`,
      });
    } catch {
      setMessage({ kind: 'error', text: 'No se pudo copiar al portapapeles.' });
    }
  };

  const applyPaste = () => {
    const result = parseDesign(pasteText);
    if ('error' in result) {
      setPasteError(result.error);
      return;
    }
    setPasteError(null);
    setPasteOpen(false);
    setPasteText('');
    change(result.design, true);
    setMessage({ kind: 'ok', text: 'JSON aplicado (sin guardar todavía).' });
  };

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold text-primary">Laboratorio de sonidos</h1>
        <p className="rounded-2xl bg-background p-4 font-semibold" role="note">
          <span aria-hidden="true">🧪 </span>Solo en desarrollo; para hacerlo oficial, pásale el
          JSON a Claude.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-6">
          <Card role="region" aria-labelledby={packsTitleId} className="flex flex-col gap-3">
            <h2 id={packsTitleId} className="text-xl font-extrabold">
              Paquete
            </h2>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
              {SOUND_PACKS.map((item) => {
                const active = item.id === packId;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => select(item.id, name)}
                      className={`flex min-h-16 w-full flex-col items-start gap-0.5 rounded-2xl border-2 p-3 text-left transition active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                        active
                          ? 'border-primary bg-primary/10'
                          : 'border-border bg-surface hover:border-primary'
                      }`}
                    >
                      <span className="text-2xl" aria-hidden="true">
                        {item.emoji}
                      </span>
                      <span className="font-extrabold">{item.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="text-sm text-muted">{pack.description}</p>
          </Card>

          <Card role="region" aria-labelledby={soundsTitleId} className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id={soundsTitleId} className="text-xl font-extrabold">
                Sonidos
              </h2>
              <Button
                variant="secondary"
                onClick={playingAll ? stopAll : playAll}
                className="min-h-10 px-3 text-sm"
              >
                <span aria-hidden="true">{playingAll ? '⏹️' : '▶️'}</span>
                {playingAll ? 'Detener' : 'Reproducir todos'}
              </Button>
            </div>
            <ul className="flex flex-col gap-2">
              {SOUND_NAMES.map((sound) => {
                const active = sound === name;
                return (
                  <li key={sound} className="flex items-stretch gap-2">
                    <Button
                      variant="secondary"
                      aria-label={`Reproducir ${SOUND_LABELS[sound]}`}
                      onClick={() =>
                        play(sound === name ? draft : effectiveDesign(packId, sound), sound)
                      }
                      className="min-h-11 shrink-0 px-3"
                    >
                      <span aria-hidden="true">▶</span>
                    </Button>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => select(packId, sound)}
                      className={`flex min-h-11 flex-1 items-center justify-between gap-2 rounded-2xl border-2 px-3 text-left font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                        active
                          ? 'border-primary bg-primary text-on-primary'
                          : 'border-border bg-surface hover:border-primary'
                      }`}
                    >
                      <span className="flex flex-col">
                        {SOUND_LABELS[sound]}
                        <span className="text-xs font-semibold opacity-80">{sound}</span>
                      </span>
                      {adjusted.has(sound) && (
                        <span className="rounded-full bg-gold-fill px-2 text-xs font-extrabold text-foreground">
                          ajuste local
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>

        <Card role="region" aria-labelledby={editorTitleId} className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h2 id={editorTitleId} className="text-2xl font-extrabold">
              {pack.emoji} {pack.name} · {SOUND_LABELS[name]}{' '}
              <span className="text-base font-semibold text-muted">({name})</span>
            </h2>
            <p className="text-sm font-semibold text-muted" aria-live="polite">
              {override ? 'Usando ajuste local.' : 'Sonido original del paquete.'}
              {unsaved && ' Hay cambios sin guardar.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={() => play(draft)}>
              <span aria-hidden="true">▶️</span>
              Reproducir
            </Button>
            <Button variant="secondary" onClick={save}>
              Guardar como ajuste local
            </Button>
            <Button variant="secondary" onClick={reset} disabled={!override && !unsaved}>
              Restablecer
            </Button>
            <Button variant="secondary" onClick={() => void copy('sound')}>
              Copiar JSON del sonido
            </Button>
            <Button variant="secondary" onClick={() => void copy('pack')}>
              Copiar JSON del paquete
            </Button>
            <Button
              variant="secondary"
              aria-expanded={pasteOpen}
              onClick={() => {
                setPasteOpen(!pasteOpen);
                setPasteError(null);
              }}
            >
              Pegar JSON
            </Button>
          </div>

          {message && (
            <p
              role={message.kind === 'error' ? 'alert' : 'status'}
              className={`rounded-2xl p-3 font-semibold ${
                message.kind === 'error' ? 'bg-error/10 text-error' : 'bg-success/10'
              }`}
            >
              {message.text}
            </p>
          )}

          {pasteOpen && (
            <div className="flex flex-col gap-2">
              <label
                htmlFor={pasteId}
                className="text-xs font-extrabold tracking-wide text-muted uppercase"
              >
                JSON del sonido
              </label>
              <textarea
                id={pasteId}
                value={pasteText}
                onChange={(event) => setPasteText(event.target.value)}
                rows={8}
                placeholder='{ "instrument": { ... }, "notes": [ ... ], "gain": 0.5, "reverb": 0.2 }'
                aria-invalid={pasteError !== null}
                className="w-full rounded-2xl border-2 border-border bg-background p-3 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
              />
              {pasteError && (
                <p role="alert" className="font-semibold text-error">
                  {pasteError}
                </p>
              )}
              <Button onClick={applyPaste} className="self-start">
                Aplicar JSON
              </Button>
            </div>
          )}

          {name === 'correct' && (
            <div className="max-w-md">
              <SliderField
                label="Combo (aciertos seguidos)"
                min={0}
                max={12}
                step={1}
                value={combo}
                hint="Con combo, «Acierto» sube de tono: prueba que siga sonando bien."
                onChange={setCombo}
                onCommit={(value) =>
                  previewDesign(draft, packId, value > 0 ? { combo: value } : undefined)
                }
              />
            </div>
          )}

          <SoundEditor design={draft} onChange={change} />
        </Card>
      </div>
    </section>
  );
}
