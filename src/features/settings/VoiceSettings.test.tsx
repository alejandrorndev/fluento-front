import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readSpeechPreferences } from '@/shared/speech/preferences';
import { renderWithProviders } from '@/test/render';
import {
  installSpeechSynthesisMock,
  uninstallSpeechSynthesisMock,
  type SpeechSynthesisMock,
} from '@/test/speech-mocks';
import { SettingsPage } from './SettingsPage';
import { VOICE_SAMPLE } from './VoiceSettings';

const ARIA = 'Microsoft Aria Online (Natural) - English (United States)';
const SONIA = 'Microsoft Sonia Online (Natural) - English (United Kingdom)';

let tts: SpeechSynthesisMock;

beforeEach(() => {
  localStorage.clear();
  tts = installSpeechSynthesisMock();
});

afterEach(() => uninstallSpeechSynthesisMock());

function renderSettings() {
  renderWithProviders(<SettingsPage />, { route: '/settings' });
  return screen.getByRole('region', { name: /Voz/ });
}

function voiceNames() {
  return within(screen.getByRole('combobox', { name: 'Voz' }))
    .getAllByRole('option')
    .map((option) => option.textContent);
}

describe('Ajustes: Voz', () => {
  it('por defecto: en-US, voz automática y velocidad normal; lista solo voces del acento', () => {
    const panel = renderSettings();
    expect(screen.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: /Estados Unidos/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(panel).getByRole('button', { name: 'Normal' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('combobox', { name: 'Voz' })).toHaveValue('');
    // Las "Natural/Online" primero; nada de en-GB ni de español.
    expect(voiceNames()).toEqual(['Automática (la más natural)', ARIA, 'Google US English']);
  });

  it('al cambiar de acento filtra las voces y olvida la voz elegida', async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Voz' }), 'Google US English');
    expect(readSpeechPreferences().voiceURI).toBe('Google US English');

    await user.click(screen.getByRole('button', { name: /Reino Unido/ }));

    expect(readSpeechPreferences()).toEqual({
      accent: 'en-GB',
      voiceURI: null,
      rate: 1,
      autoplay: true,
    });
    expect(voiceNames()).toEqual([
      'Automática (la más natural)',
      SONIA,
      'Google UK English Female',
    ]);
  });

  it('"Reproducir audio automáticamente (lento)" viene activado y se guarda al apagarlo', async () => {
    const user = userEvent.setup();
    const panel = renderSettings();
    const toggle = within(panel).getByRole('switch', { name: /Reproducir audio automáticamente/ });
    expect(toggle).toHaveAttribute('aria-checked', 'true');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(readSpeechPreferences().autoplay).toBe(false);
  });

  it('guarda la velocidad lenta', async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole('button', { name: /Lenta/ }));
    expect(readSpeechPreferences().rate).toBe(0.75);
    expect(screen.getByRole('button', { name: /Lenta/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('"Probar" lee la frase con la voz, el acento y la velocidad elegidos, y se puede detener', async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole('button', { name: /Reino Unido/ }));
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Voz' }),
      'Google UK English Female',
    );
    await user.click(screen.getByRole('button', { name: /Lenta/ }));

    await user.click(screen.getByRole('button', { name: 'Probar' }));
    expect(tts.current).toMatchObject({ text: VOICE_SAMPLE, lang: 'en-GB', rate: 0.75 });
    expect(tts.current?.voice?.name).toBe('Google UK English Female');

    await user.click(screen.getByRole('button', { name: 'Detener' }));
    expect(tts.current).toBeNull();
    expect(screen.getByRole('button', { name: 'Probar' })).toBeInTheDocument();
  });

  it('sin síntesis de voz lo avisa y no ofrece "Probar"', () => {
    uninstallSpeechSynthesisMock();
    renderSettings();
    expect(screen.getByText(/Tu navegador no puede leer en voz alta/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Probar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Voz' })).not.toBeInTheDocument();
  });
});
