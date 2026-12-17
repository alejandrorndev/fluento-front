import { AccountSection } from '@/features/account/AccountSection';
import { AboutSection } from './AboutSection';
import { LevelSection } from './LevelSection';
import { SoundSettings } from './SoundSettings';
import { VoiceSettings } from './VoiceSettings';

/** Perfil y ajustes: la cuenta y el nivel de inglés (en el servidor), la voz y los sonidos (en este navegador) y "Acerca de". */
export function SettingsPage() {
  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-3xl font-extrabold text-primary">Ajustes</h1>
      <AccountSection />
      <LevelSection />
      <VoiceSettings />
      <SoundSettings />
      <AboutSection />
    </section>
  );
}
