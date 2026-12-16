import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SOUND_PACKS } from '@/shared/sound';
import { readSoundPreferences, SOUND_PREFERENCES_KEY } from '@/shared/sound/preferences';
import { SOUND_TEST_GAP_MS, SoundSettings } from './SoundSettings';

const mockPlay = jest.fn();

jest.mock('@/shared/sound', () => ({
  ...jest.requireActual<typeof import('@/shared/sound')>('@/shared/sound'),
  playSound: (...args: unknown[]) => {
    mockPlay(...args);
  },
}));

beforeEach(() => localStorage.clear());

function renderSounds() {
  render(<SoundSettings />);
  return {
    toggle: screen.getByRole('switch', { name: 'Sonidos del juego' }),
    volume: screen.getByRole('slider', { name: 'Volumen' }),
    test: screen.getByRole('button', { name: 'Probar sonidos' }),
  };
}

describe('Ajustes: Sonidos', () => {
  it('por defecto: encendidos y volumen 60 %', () => {
    const { toggle, volume, test } = renderSounds();
    expect(screen.getByRole('region', { name: /Sonidos/ })).toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(volume).toHaveValue('60');
    expect(volume).toBeEnabled();
    expect(test).toBeEnabled();
  });

  it('el interruptor apaga los sonidos y deshabilita volumen y "Probar"', async () => {
    const user = userEvent.setup();
    const { toggle, volume, test } = renderSounds();

    await user.click(toggle);

    expect(readSoundPreferences().enabled).toBe(false);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(volume).toBeDisabled();
    expect(test).toBeDisabled();

    await user.click(toggle);
    expect(readSoundPreferences().enabled).toBe(true);
    expect(volume).toBeEnabled();
  });

  it('guarda el volumen', () => {
    const { volume } = renderSounds();
    // Los sliders no se pueden arrastrar en jsdom: se cambia el valor directamente.
    fireEvent.change(volume, { target: { value: '25' } });
    expect(readSoundPreferences().volume).toBe(0.25);
    expect(volume).toHaveValue('25');
  });

  it('"Probar" reproduce acierto, fallo y fanfarria, con pausas', async () => {
    jest.useFakeTimers();
    try {
      const user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) });
      const { test } = renderSounds();

      await user.click(test);
      expect(mockPlay).toHaveBeenCalledTimes(1);
      expect(mockPlay).toHaveBeenLastCalledWith('correct');

      act(() => jest.advanceTimersByTime(SOUND_TEST_GAP_MS));
      expect(mockPlay).toHaveBeenCalledTimes(2);
      expect(mockPlay).toHaveBeenLastCalledWith('incorrect');

      act(() => jest.advanceTimersByTime(SOUND_TEST_GAP_MS));
      expect(mockPlay).toHaveBeenCalledTimes(3);
      expect(mockPlay).toHaveBeenLastCalledWith('complete');
    } finally {
      jest.useRealTimers();
    }
  });

  it('muestra solo Zen y Clásico, con Zen elegido por defecto', () => {
    renderSounds();
    const group = screen.getByRole('group', { name: 'Paquete de sonidos' });
    const radios = within(group).getAllByRole('radio');
    expect(radios).toHaveLength(2);
    expect(SOUND_PACKS).toHaveLength(2);
    expect(radios[0]).toHaveAccessibleName(/^Zen/);
    expect(radios[1]).toHaveAccessibleName(/^Clásico/);
    SOUND_PACKS.forEach((pack) => {
      expect(within(group).getByText(pack.name)).toBeInTheDocument();
      expect(within(group).getByText(pack.description)).toBeInTheDocument();
    });
    expect(screen.getByRole('radio', { name: /^Zen/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^Clásico/ })).not.toBeChecked();
  });

  it('si había guardado un paquete que ya no existe, aparece Zen elegido', () => {
    localStorage.setItem(SOUND_PREFERENCES_KEY, JSON.stringify({ enabled: true, pack: 'marimba' }));
    renderSounds();
    expect(screen.getByRole('radio', { name: /^Zen/ })).toBeChecked();
  });

  it('al elegir un paquete se guarda y suena su acierto', async () => {
    const user = userEvent.setup();
    renderSounds();

    await user.click(screen.getByRole('radio', { name: /^Clásico/ }));

    expect(readSoundPreferences().pack).toBe('clasico');
    expect(screen.getByRole('radio', { name: /^Clásico/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^Zen/ })).not.toBeChecked();
    expect(mockPlay).toHaveBeenCalledTimes(1);
    expect(mockPlay).toHaveBeenLastCalledWith('correct');
  });
});
