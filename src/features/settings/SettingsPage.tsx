import { VoiceSettings } from './VoiceSettings';

/** Ajustes de la app que viven en este navegador. Por ahora, la voz. */
export function SettingsPage() {
  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-3xl font-extrabold text-primary">Ajustes</h1>
      <VoiceSettings />
    </section>
  );
}
