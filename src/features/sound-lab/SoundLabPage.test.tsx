import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SoundDesign, SoundName, SoundPack, SoundPackId } from '@/shared/sound/types';
import { SOUND_LABELS, SOUND_NAMES } from './design-utils';
import { SoundLabPage } from './SoundLabPage';

jest.mock('@/shared/sound', () => {
  const names: SoundName[] = [
    'correct',
    'incorrect',
    'complete',
    'perfect',
    'achievement',
    'levelUp',
    'lifeLost',
    'gameOver',
  ];
  const design = (midi: number, attack: number): SoundDesign => ({
    instrument: {
      wave: 'fm',
      fm: { ratio: 4, index: 3, indexDecay: 0.1 },
      attack,
      decay: 0.2,
      sustain: 0,
      release: 0.1,
    },
    notes: [{ midi, at: 0, dur: 0.1 }],
    gain: 0.5,
    reverb: 0.2,
  });
  const pack = (id: SoundPackId, name: string, emoji: string, attack: number): SoundPack => ({
    id,
    name,
    emoji,
    description: `Descripción de ${name}`,
    reverb: { seconds: 1, decay: 2 },
    sounds: Object.fromEntries(names.map((sound, i) => [sound, design(72 + i, attack)])) as Record<
      SoundName,
      SoundDesign
    >,
  });
  const packs = [pack('zen', 'Zen', '🍃', 0.002), pack('clasico', 'Clásico', '🎵', 0.01)];
  const overrides = new Map<string, SoundDesign>();
  return {
    DEFAULT_SOUND_PACK: 'zen',
    SOUND_PACKS: packs,
    getPack: (id: SoundPackId) => packs.find((item) => item.id === id) ?? packs[0],
    previewDesign: jest.fn(),
    getLabOverride: (id: SoundPackId, name: SoundName) => overrides.get(`${id}/${name}`) ?? null,
    setLabOverride: jest.fn((id: SoundPackId, name: SoundName, value: SoundDesign | null) => {
      if (value) overrides.set(`${id}/${name}`, value);
      else overrides.delete(`${id}/${name}`);
    }),
    __overrides: overrides,
  };
});

type SoundMock = {
  SOUND_PACKS: SoundPack[];
  previewDesign: jest.Mock;
  setLabOverride: jest.Mock;
  __overrides: Map<string, SoundDesign>;
};
const sound = jest.requireMock<SoundMock>('@/shared/sound');
const zen = sound.SOUND_PACKS[0];
const clasico = sound.SOUND_PACKS[1];

/** El último diseño que se mandó a sonar. */
const lastPlayed = () => sound.previewDesign.mock.lastCall as [SoundDesign, SoundPackId, unknown];

beforeEach(() => {
  sound.__overrides.clear();
  sound.previewDesign.mockClear();
  sound.setLabOverride.mockClear();
});

describe('SoundLabPage', () => {
  it('muestra los paquetes, los 8 sonidos y el aviso de solo desarrollo', () => {
    render(<SoundLabPage />);

    expect(screen.getByRole('heading', { name: 'Laboratorio de sonidos' })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(
      'Solo en desarrollo; para hacerlo oficial, pásale el JSON a Claude.',
    );
    const packs = screen.getByRole('region', { name: 'Paquete' });
    expect(within(packs).getByRole('button', { name: /Zen/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(packs).getByRole('button', { name: /Clásico/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    const sounds = screen.getByRole('region', { name: /Sonidos/ });
    for (const name of SOUND_NAMES) {
      const label = SOUND_LABELS[name];
      expect(
        within(sounds).getByRole('button', { name: `Reproducir ${label}` }),
      ).toBeInTheDocument();
      expect(within(sounds).getByRole('button', { name: `${label} ${name}` })).toBeInTheDocument();
    }
  });

  it('▶ reproduce el diseño del sonido con el paquete elegido', async () => {
    const user = userEvent.setup();
    render(<SoundLabPage />);

    await user.click(screen.getByRole('button', { name: 'Reproducir Fallo' }));
    expect(sound.previewDesign).toHaveBeenLastCalledWith(zen.sounds.incorrect, 'zen', undefined);

    await user.click(screen.getByRole('button', { name: /Clásico/ }));
    await user.click(screen.getByRole('button', { name: 'Reproducir Logro' }));
    expect(sound.previewDesign).toHaveBeenLastCalledWith(
      clasico.sounds.achievement,
      'clasico',
      undefined,
    );
  });

  it('al soltar un control suena el diseño editado, y ▶ Reproducir usa el borrador', async () => {
    const user = userEvent.setup();
    render(<SoundLabPage />);

    const attack = screen.getByRole('slider', { name: 'Ataque (s)' });
    fireEvent.change(attack, { target: { value: '0.05' } });
    expect(sound.previewDesign).not.toHaveBeenCalled();
    fireEvent.pointerUp(attack);

    const [played, packId] = lastPlayed();
    expect(packId).toBe('zen');
    expect(played.instrument.attack).toBe(0.05);
    expect(played.notes).toEqual(zen.sounds.correct.notes);
    expect(screen.getByText(/Hay cambios sin guardar/)).toBeInTheDocument();

    fireEvent.change(screen.getByRole('slider', { name: 'Eco (reverb)' }), {
      target: { value: '0.8' },
    });
    await user.click(screen.getByRole('button', { name: 'Reproducir' }));
    expect(lastPlayed()[0]).toMatchObject({ reverb: 0.8, instrument: { attack: 0.05 } });
  });

  it('editar una nota muestra su nombre y suena al salir del campo', async () => {
    const user = userEvent.setup();
    render(<SoundLabPage />);

    const midi = screen.getByRole('spinbutton', { name: 'Nota (midi)' });
    await user.clear(midi);
    await user.type(midi, '76');
    expect(sound.previewDesign).not.toHaveBeenCalled();
    await user.tab();

    expect(lastPlayed()[0].notes[0].midi).toBe(76);
    expect(screen.getByText('Nota 1 · E5')).toBeInTheDocument();
  });

  it('transponer y añadir notas cambian el diseño reproducido', async () => {
    const user = userEvent.setup();
    render(<SoundLabPage />);

    await user.click(screen.getByRole('button', { name: '+1 octava' }));
    expect(lastPlayed()[0].notes[0].midi).toBe(84);

    await user.click(screen.getByRole('button', { name: /Añadir nota/ }));
    expect(lastPlayed()[0].notes).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Quitar nota 2' })).toBeEnabled();
  });

  it('el combo de «Acierto» se pasa a previewDesign', () => {
    render(<SoundLabPage />);

    const combo = screen.getByRole('slider', { name: 'Combo (aciertos seguidos)' });
    fireEvent.change(combo, { target: { value: '5' } });
    fireEvent.pointerUp(combo);

    expect(sound.previewDesign).toHaveBeenLastCalledWith(zen.sounds.correct, 'zen', {
      combo: 5,
    });
  });

  it('guarda el ajuste local, lo marca en la lista y «Restablecer» lo quita', async () => {
    const user = userEvent.setup();
    render(<SoundLabPage />);
    const sounds = screen.getByRole('region', { name: /Sonidos/ });

    const attack = screen.getByRole('slider', { name: 'Ataque (s)' });
    fireEvent.change(attack, { target: { value: '0.1' } });
    await user.click(screen.getByRole('button', { name: 'Guardar como ajuste local' }));

    const [savedPack, savedName, savedDesign] = sound.setLabOverride.mock.lastCall as [
      SoundPackId,
      SoundName,
      SoundDesign,
    ];
    expect([savedPack, savedName]).toEqual(['zen', 'correct']);
    expect(savedDesign.instrument.attack).toBe(0.1);
    expect(screen.getByRole('status')).toHaveTextContent('guardado como ajuste local');
    expect(within(sounds).getByText('ajuste local')).toBeInTheDocument();
    expect(screen.getByText('Usando ajuste local.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Restablecer' }));

    expect(sound.setLabOverride).toHaveBeenLastCalledWith('zen', 'correct', null);
    expect(within(sounds).queryByText('ajuste local')).not.toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Ataque (s)' })).toHaveValue('0.002');
    expect(lastPlayed()[0]).toEqual(zen.sounds.correct);
  });

  it('al elegir un sonido con ajuste local se carga el ajuste', async () => {
    const user = userEvent.setup();
    sound.__overrides.set('zen/perfect', { ...zen.sounds.perfect, gain: 0.9 });
    render(<SoundLabPage />);

    await user.click(screen.getByRole('button', { name: /^Lección perfecta/ }));
    await user.click(screen.getByRole('button', { name: 'Reproducir' }));

    expect(lastPlayed()[0].gain).toBe(0.9);
  });

  describe('JSON', () => {
    const writeText = jest.fn<Promise<void>, [string]>();

    beforeEach(() => {
      writeText.mockReset().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText },
      });
    });

    it('copia el diseño del sonido y el paquete entero con el borrador', async () => {
      const user = userEvent.setup();
      // userEvent instala su propio portapapeles: se vuelve a poner el simulado.
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
      render(<SoundLabPage />);

      fireEvent.change(screen.getByRole('slider', { name: 'Volumen (gain)' }), {
        target: { value: '0.3' },
      });
      await user.click(screen.getByRole('button', { name: 'Copiar JSON del sonido' }));

      const copied = JSON.parse(writeText.mock.lastCall![0]) as SoundDesign;
      expect(copied).toEqual({ ...zen.sounds.correct, gain: 0.3 });
      expect(screen.getByRole('status')).toHaveTextContent('JSON del sonido copiado.');

      await user.click(screen.getByRole('button', { name: 'Copiar JSON del paquete' }));
      const copiedPack = JSON.parse(writeText.mock.lastCall![0]) as SoundPack;
      expect(copiedPack.id).toBe('zen');
      expect(copiedPack.sounds.correct.gain).toBe(0.3);
      expect(copiedPack.sounds.incorrect).toEqual(zen.sounds.incorrect);
    });

    it('si el portapapeles falla, lo avisa', async () => {
      const user = userEvent.setup();
      writeText.mockRejectedValue(new Error('denegado'));
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
      render(<SoundLabPage />);

      await user.click(screen.getByRole('button', { name: 'Copiar JSON del sonido' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo copiar');
    });

    it('pegar JSON inválido muestra el error; uno válido se aplica y suena', async () => {
      const user = userEvent.setup();
      render(<SoundLabPage />);

      await user.click(screen.getByRole('button', { name: 'Pegar JSON' }));
      const box = screen.getByRole('textbox', { name: 'JSON del sonido' });

      fireEvent.change(box, { target: { value: '{ esto no es json' } });
      await user.click(screen.getByRole('button', { name: 'Aplicar JSON' }));
      expect(screen.getByRole('alert')).toHaveTextContent('No es JSON válido');
      expect(sound.previewDesign).not.toHaveBeenCalled();

      fireEvent.change(box, { target: { value: '{ "gain": 0.5 }' } });
      await user.click(screen.getByRole('button', { name: 'Aplicar JSON' }));
      expect(screen.getByRole('alert')).toHaveTextContent('Falta "reverb"');

      const pasted = {
        ...zen.sounds.correct,
        gain: 0.25,
        notes: [{ midi: 64, at: 0, dur: 0.2 }],
      };
      fireEvent.change(box, { target: { value: JSON.stringify(pasted) } });
      await user.click(screen.getByRole('button', { name: 'Aplicar JSON' }));

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(lastPlayed()[0]).toEqual(pasted);
      expect(screen.getByText('Nota 1 · E4')).toBeInTheDocument();
    });
  });

  it('«Reproducir todos» toca los 8 sonidos en secuencia', () => {
    jest.useFakeTimers();
    try {
      render(<SoundLabPage />);

      fireEvent.click(screen.getByRole('button', { name: /Reproducir todos/ }));
      jest.runAllTimers();

      expect(sound.previewDesign.mock.calls.map(([design]) => design as SoundDesign)).toEqual(
        SOUND_NAMES.map((name) => zen.sounds[name]),
      );
    } finally {
      jest.useRealTimers();
    }
  });
});
