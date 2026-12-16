import { AccountSection } from '@/features/account/AccountSection';
import { AboutSection } from './AboutSection';
import { VoiceSettings } from './VoiceSettings';

/** Perfil y ajustes: la cuenta (en el servidor), la voz (en este navegador) y "Acerca de". */
export function SettingsPage() {
  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-3xl font-extrabold text-primary">Ajustes</h1>
      <AccountSection />
      <VoiceSettings />
      <AboutSection />
    </section>
  );
}
