import { useId } from 'react';
import type { Instrument, SoundDesign, SoundNote } from '@/shared/sound/types';
import { Button } from '@/shared/ui/Button';
import { FieldGroup, NumberField, SelectField, SliderField } from './controls';
import {
  DEFAULT_FILTER,
  DEFAULT_FM,
  FILTER_TYPES,
  midiToName,
  nextNote,
  transpose,
  WAVES,
} from './design-utils';

type SoundEditorProps = {
  design: SoundDesign;
  /** `play`: el cambio viene de soltar un control y debe sonar. */
  onChange: (design: SoundDesign, play: boolean) => void;
};

const seconds = (value: number) => `${value.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')} s`;
const percent = (value: number) => `${Math.round(value * 100)} %`;
const hertz = (value: number) => `${Math.round(value)} Hz`;

const TRANSPOSE_STEPS: { semitones: number; label: string }[] = [
  { semitones: -12, label: '−1 octava' },
  { semitones: -1, label: '−1 semitono' },
  { semitones: 1, label: '+1 semitono' },
  { semitones: 12, label: '+1 octava' },
];

/** Controles del sonido elegido: instrumento, mezcla y notas. Cada control suena al soltarlo. */
export function SoundEditor({ design, onChange }: SoundEditorProps) {
  const notesTitleId = useId();
  const { instrument } = design;

  const withInstrument = (patch: Partial<Instrument>): SoundDesign => ({
    ...design,
    instrument: { ...instrument, ...patch },
  });
  // Deslizador de un campo del instrumento: cambia al moverlo y suena al soltarlo.
  const instrumentSlider = (
    key: 'attack' | 'decay' | 'sustain' | 'release' | 'detune' | 'shimmer' | 'noise',
  ) => ({
    value: instrument[key] ?? 0,
    onChange: (value: number) => onChange(withInstrument({ [key]: value }), false),
    onCommit: (value: number) => onChange(withInstrument({ [key]: value }), true),
  });

  const fm = instrument.fm ?? DEFAULT_FM;
  const fmSlider = (key: keyof typeof fm) => ({
    value: fm[key],
    onChange: (value: number) => onChange(withInstrument({ fm: { ...fm, [key]: value } }), false),
    onCommit: (value: number) => onChange(withInstrument({ fm: { ...fm, [key]: value } }), true),
  });

  const filter = instrument.filter;
  const filterSlider = (key: 'freq' | 'q' | 'envAmount') => {
    const current = filter ?? DEFAULT_FILTER;
    return {
      value: current[key] ?? 0,
      onChange: (value: number) =>
        onChange(withInstrument({ filter: { ...current, [key]: value } }), false),
      onCommit: (value: number) =>
        onChange(withInstrument({ filter: { ...current, [key]: value } }), true),
    };
  };

  const mixSlider = (key: 'gain' | 'reverb') => ({
    value: design[key],
    onChange: (value: number) => onChange({ ...design, [key]: value }, false),
    onCommit: (value: number) => onChange({ ...design, [key]: value }, true),
  });

  const setNote = (index: number, patch: Partial<SoundNote>) => {
    const notes = design.notes.map((note, i) => {
      if (i !== index) return note;
      const next = { ...note, ...patch };
      if (next.glideTo === undefined) delete next.glideTo;
      if (next.gain === undefined) delete next.gain;
      return next;
    });
    onChange({ ...design, notes }, false);
  };

  return (
    <div className="flex flex-col gap-8">
      <FieldGroup title="Instrumento">
        <SelectField
          label="Forma de onda"
          value={instrument.wave}
          options={WAVES}
          onChange={(wave) => {
            const patch: Partial<Instrument> = { wave };
            if (wave === 'fm' && !instrument.fm) patch.fm = DEFAULT_FM;
            onChange(withInstrument(patch), true);
          }}
        />
        {instrument.wave === 'fm' && (
          <>
            <SliderField
              label="FM: relación (ratio)"
              min={0.5}
              max={12}
              step={0.01}
              hint="Entero = afinado (madera ~4); no entero = campana (~3.5)."
              {...fmSlider('ratio')}
            />
            <SliderField
              label="FM: índice (metal)"
              min={0}
              max={20}
              step={0.1}
              hint="Cuánto brillo metálico tiene el golpe."
              {...fmSlider('index')}
            />
            <SliderField
              label="FM: caída del índice (s)"
              min={0.01}
              max={2}
              step={0.01}
              format={seconds}
              hint="Corto = golpe de madera; largo = campana."
              {...fmSlider('indexDecay')}
            />
          </>
        )}
      </FieldGroup>

      <FieldGroup title="Envolvente (ADSR)">
        <SliderField
          label="Ataque (s)"
          min={0}
          max={0.3}
          step={0.001}
          format={seconds}
          hint="Cuánto tarda en sonar del todo. 0 = golpe seco."
          {...instrumentSlider('attack')}
        />
        <SliderField
          label="Caída (decay, s)"
          min={0}
          max={2}
          step={0.01}
          format={seconds}
          hint="Cuánto tarda en bajar al nivel sostenido."
          {...instrumentSlider('decay')}
        />
        <SliderField
          label="Sostenido (sustain)"
          min={0}
          max={1}
          step={0.01}
          format={percent}
          hint="Nivel mientras dura la nota. 0 = percusivo."
          {...instrumentSlider('sustain')}
        />
        <SliderField
          label="Cola (release, s)"
          min={0}
          max={2}
          step={0.01}
          format={seconds}
          hint="Cuánto se apaga después de la nota."
          {...instrumentSlider('release')}
        />
      </FieldGroup>

      <FieldGroup title="Filtro">
        <label className="flex min-h-11 items-center gap-3 font-bold sm:col-span-2">
          <input
            type="checkbox"
            checked={filter !== undefined}
            onChange={(event) =>
              onChange(
                withInstrument({ filter: event.target.checked ? DEFAULT_FILTER : undefined }),
                true,
              )
            }
            className="size-5 accent-primary"
          />
          Usar filtro
        </label>
        {filter && (
          <>
            <SelectField
              label="Tipo de filtro"
              value={filter.type}
              options={FILTER_TYPES}
              onChange={(type) => onChange(withInstrument({ filter: { ...filter, type } }), true)}
            />
            <SliderField
              label="Frecuencia de corte (Hz)"
              min={50}
              max={12000}
              step={10}
              format={hertz}
              hint="Pasa bajos: más baja = más apagado."
              {...filterSlider('freq')}
            />
            <SliderField
              label="Resonancia (Q)"
              min={0.1}
              max={20}
              step={0.1}
              hint="Alta = pitido en la frecuencia de corte."
              {...filterSlider('q')}
            />
            <SliderField
              label="Barrido al ataque (Hz)"
              min={0}
              max={8000}
              step={10}
              format={hertz}
              hint="Abre el filtro al empezar y cae a la frecuencia de corte."
              {...filterSlider('envAmount')}
            />
          </>
        )}
      </FieldGroup>

      <FieldGroup title="Color">
        <SliderField
          label="Coro (detune, cents)"
          min={0}
          max={50}
          step={1}
          format={(value) => `${value} cents`}
          hint="Dos voces un poco desafinadas: más ancho. 0 = una voz."
          {...instrumentSlider('detune')}
        />
        <SliderField
          label="Brillo (shimmer)"
          min={0}
          max={1}
          step={0.01}
          format={percent}
          hint="Voz extra una octava arriba."
          {...instrumentSlider('shimmer')}
        />
        <SliderField
          label="Golpe de ruido (noise)"
          min={0}
          max={1}
          step={0.01}
          format={percent}
          hint="Transiente corto al inicio: «tok», «pop»."
          {...instrumentSlider('noise')}
        />
      </FieldGroup>

      <FieldGroup title="Mezcla">
        <SliderField
          label="Volumen (gain)"
          min={0}
          max={1}
          step={0.01}
          format={percent}
          {...mixSlider('gain')}
        />
        <SliderField
          label="Eco (reverb)"
          min={0}
          max={1}
          step={0.01}
          format={percent}
          hint="Cuánto va a la reverberación del paquete."
          {...mixSlider('reverb')}
        />
      </FieldGroup>

      <div role="group" aria-labelledby={notesTitleId} className="flex flex-col gap-3">
        <h3 id={notesTitleId} className="text-lg font-extrabold">
          Notas
        </h3>
        <p className="text-sm text-muted">
          Nota en MIDI (60 = C4, 72 = C5); tiempos en segundos desde el inicio del sonido. Suena al
          salir de cada campo.
        </p>
        <div className="flex flex-wrap gap-2">
          {TRANSPOSE_STEPS.map((step) => (
            <Button
              key={step.semitones}
              variant="secondary"
              onClick={() => onChange(transpose(design, step.semitones), true)}
              className="min-h-10 px-3 text-sm"
            >
              {step.label}
            </Button>
          ))}
        </div>
        <ol className="flex flex-col gap-3">
          {design.notes.map((note, index) => (
            <li key={index}>
              <fieldset className="rounded-2xl border-2 border-border p-3">
                <legend className="px-1 font-extrabold">
                  Nota {index + 1} · {midiToName(note.midi)}
                </legend>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 lg:items-end">
                  <NumberField
                    label="Nota (midi)"
                    value={note.midi}
                    step={1}
                    min={0}
                    max={127}
                    extra={midiToName(note.midi)}
                    onChange={(value) => setNote(index, { midi: value ?? note.midi })}
                    onCommit={() => onChange(design, true)}
                  />
                  <NumberField
                    label="Inicio (s)"
                    value={note.at}
                    step={0.01}
                    min={0}
                    onChange={(value) => setNote(index, { at: value ?? note.at })}
                    onCommit={() => onChange(design, true)}
                  />
                  <NumberField
                    label="Duración (s)"
                    value={note.dur}
                    step={0.01}
                    min={0.01}
                    onChange={(value) => setNote(index, { dur: value ?? note.dur })}
                    onCommit={() => onChange(design, true)}
                  />
                  <NumberField
                    label="Volumen (0–1)"
                    value={note.gain}
                    step={0.05}
                    min={0}
                    max={1}
                    optional
                    placeholder="1"
                    onChange={(value) => setNote(index, { gain: value })}
                    onCommit={() => onChange(design, true)}
                  />
                  <NumberField
                    label="Desliza a (midi)"
                    value={note.glideTo}
                    step={1}
                    min={0}
                    max={127}
                    optional
                    placeholder="—"
                    extra={note.glideTo !== undefined ? midiToName(note.glideTo) : 'sin deslizar'}
                    onChange={(value) => setNote(index, { glideTo: value })}
                    onCommit={() => onChange(design, true)}
                  />
                  <Button
                    variant="secondary"
                    aria-label={`Quitar nota ${index + 1}`}
                    disabled={design.notes.length <= 1}
                    onClick={() =>
                      onChange(
                        { ...design, notes: design.notes.filter((_, i) => i !== index) },
                        true,
                      )
                    }
                    className="min-h-11 px-3 text-sm"
                  >
                    Quitar
                  </Button>
                </div>
              </fieldset>
            </li>
          ))}
        </ol>
        <Button
          variant="secondary"
          onClick={() =>
            onChange({ ...design, notes: [...design.notes, nextNote(design.notes)] }, true)
          }
          className="self-start"
        >
          <span aria-hidden="true">＋</span>
          Añadir nota
        </Button>
      </div>
    </div>
  );
}
