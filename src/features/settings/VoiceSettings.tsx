import { useId } from 'react';
import { useSpeechPreferences } from '@/shared/speech/preferences';
import { NORMAL_RATE, SLOW_RATE, voicesForAccent, type Accent } from '@/shared/speech/synthesis';
import { useSpeak, useVoices } from '@/shared/speech/useSpeak';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Chip, ChipGroupLabel, ChipRow } from '@/shared/ui/Chip';

/** Frase de "Probar". */
export const VOICE_SAMPLE = 'Hello! This is how I will read English to you.';

// Sin banderas: en Windows los emojis de bandera salen como letras ("US", "GB").
const ACCENTS: { value: Accent; label: string }[] = [
  { value: 'en-US', label: 'Estados Unidos' },
  { value: 'en-GB', label: 'Reino Unido' },
];

/**
 * Panel "Voz": acento, voz concreta (filtrada por acento), velocidad y "Probar". Se guarda en este
 * navegador (localStorage); lo usan todos los 🔊 y el reconocimiento de voz (acento).
 */
export function VoiceSettings() {
  const titleId = useId();
  const accentLabelId = useId();
  const rateLabelId = useId();
  const voiceSelectId = useId();
  const { preferences, updatePreferences } = useSpeechPreferences();
  const voices = useVoices();
  const { status, speaking, speak, cancel } = useSpeak();

  const accentVoices = voicesForAccent(voices.voices, preferences.accent);
  // Una voz guardada que ya no existe (otro navegador, otro acento) cuenta como "automática".
  const voiceURI = accentVoices.some((voice) => voice.voiceURI === preferences.voiceURI)
    ? preferences.voiceURI
    : null;

  return (
    <Card role="region" aria-labelledby={titleId} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="text-2xl font-extrabold">
          <span aria-hidden="true">🔊 </span>Voz
        </h2>
        <p className="text-muted">
          Cómo suena el inglés en los botones 🔊. Se guarda solo en este navegador.
        </p>
      </div>

      {status === 'unsupported' && (
        <p role="status" className="rounded-2xl bg-background p-4 font-semibold">
          Tu navegador no puede leer en voz alta. Prueba con Chrome, Edge o Safari.
        </p>
      )}
      {status === 'loading' && (
        <p role="status" className="text-muted">
          Cargando voces…
        </p>
      )}
      {status === 'no-voice' && (
        <p role="status" className="rounded-2xl bg-background p-4 font-semibold">
          Tu navegador no tiene voces en inglés. Instala una en los ajustes de idioma del sistema.
        </p>
      )}

      <div role="group" aria-labelledby={accentLabelId} className="flex flex-col gap-2">
        <ChipGroupLabel id={accentLabelId}>Acento</ChipGroupLabel>
        <ChipRow>
          {ACCENTS.map((accent) => (
            <Chip
              key={accent.value}
              active={preferences.accent === accent.value}
              onClick={() => updatePreferences({ accent: accent.value, voiceURI: null })}
            >
              {accent.label}
              <span className="text-xs font-semibold opacity-80">{accent.value}</span>
            </Chip>
          ))}
        </ChipRow>
      </div>

      {status === 'ready' && (
        <div className="flex flex-col gap-2">
          <label
            htmlFor={voiceSelectId}
            className="text-xs font-extrabold tracking-wide text-muted uppercase"
          >
            Voz
          </label>
          <select
            id={voiceSelectId}
            value={voiceURI ?? ''}
            onChange={(event) => updatePreferences({ voiceURI: event.target.value || null })}
            className="min-h-12 w-full max-w-md rounded-2xl border-2 border-border bg-background px-4 font-semibold text-foreground focus:border-primary focus:outline-none"
          >
            <option value="">Automática (la más natural)</option>
            {accentVoices.map((voice) => (
              <option key={voice.voiceURI} value={voice.voiceURI}>
                {voice.name}
              </option>
            ))}
          </select>
          {accentVoices.length === 0 && (
            <p className="text-sm text-muted">
              No hay voces de este acento en tu navegador: se usará otra voz en inglés.
            </p>
          )}
        </div>
      )}

      <div role="group" aria-labelledby={rateLabelId} className="flex flex-col gap-2">
        <ChipGroupLabel id={rateLabelId}>Velocidad</ChipGroupLabel>
        <ChipRow>
          <Chip
            active={preferences.rate === NORMAL_RATE}
            onClick={() => updatePreferences({ rate: NORMAL_RATE })}
          >
            Normal
          </Chip>
          <Chip
            active={preferences.rate === SLOW_RATE}
            onClick={() => updatePreferences({ rate: SLOW_RATE })}
          >
            Lenta <span aria-hidden="true">🐢</span>
          </Chip>
        </ChipRow>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={preferences.autoplay}
        onClick={() => updatePreferences({ autoplay: !preferences.autoplay })}
        className="flex min-h-11 items-center justify-between gap-4 rounded-2xl text-left font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span className="flex flex-col gap-0.5">
          Reproducir audio automáticamente (lento)
          <span className="text-sm font-semibold text-muted">
            Escuchar, Pronunciar, Diálogos, Historias y Estudiar dicen cada ítem al aparecer.
          </span>
        </span>
        <span
          aria-hidden="true"
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition ${
            preferences.autoplay ? 'bg-primary' : 'bg-border'
          }`}
        >
          <span
            className={`inline-block size-5 rounded-full bg-surface shadow transition ${
              preferences.autoplay ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </span>
      </button>

      {status === 'ready' && (
        <Button
          variant="secondary"
          aria-pressed={speaking}
          onClick={() => (speaking ? cancel() : void speak(VOICE_SAMPLE))}
          className="self-start"
        >
          <span aria-hidden="true">{speaking ? '⏹️' : '▶️'}</span>
          {speaking ? 'Detener' : 'Probar'}
        </Button>
      )}
    </Card>
  );
}
