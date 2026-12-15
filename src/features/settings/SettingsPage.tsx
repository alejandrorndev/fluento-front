import { AccountSection } from '@/features/account/AccountSection';
import { VoiceSettings } from './VoiceSettings';

/** Perfil y ajustes: la cuenta (en el servidor) y la voz (en este navegador). */
export function SettingsPage() {
  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-3xl font-extrabold text-primary">Ajustes</h1>
      <AccountSection />
      <VoiceSettings />
    </section>
  );
}
