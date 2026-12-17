import { act, renderHook } from '@testing-library/react';
import {
  installSpeechSynthesisMock,
  uninstallSpeechSynthesisMock,
  type SpeechSynthesisMock,
} from '@/test/speech-mocks';
import { SPEECH_PREFERENCES_KEY, writeSpeechPreferences } from './preferences';
import { useAutoplaySlow } from './useAutoplaySlow';

let tts: SpeechSynthesisMock;
beforeEach(() => {
  localStorage.removeItem(SPEECH_PREFERENCES_KEY);
  tts = installSpeechSynthesisMock();
});
afterEach(() => uninstallSpeechSynthesisMock());

const spoken = () => tts.utterances.map((utterance) => [utterance.text, utterance.rate]);

describe('useAutoplaySlow', () => {
  it('dice el texto una vez, lento, y no lo repite en otros renders', () => {
    const { rerender } = renderHook(({ text }) => useAutoplaySlow(text), {
      initialProps: { text: 'apple' },
    });
    expect(spoken()).toEqual([['apple', 0.75]]);

    rerender({ text: 'apple' });
    rerender({ text: 'apple' });
    expect(tts.speak).toHaveBeenCalledTimes(1);
  });

  it('al cambiar de texto corta el anterior y dice el nuevo', () => {
    const { rerender } = renderHook(({ text }) => useAutoplaySlow(text), {
      initialProps: { text: 'apple' },
    });
    rerender({ text: 'banana' });

    expect(tts.cancel).toHaveBeenCalled();
    expect(spoken()).toEqual([
      ['apple', 0.75],
      ['banana', 0.75],
    ]);
    expect(tts.current?.text).toBe('banana');
  });

  it('al desmontar deja de sonar', () => {
    const { unmount } = renderHook(() => useAutoplaySlow('apple'));
    expect(tts.current?.text).toBe('apple');
    unmount();
    expect(tts.current).toBeNull();
  });

  it('respeta el ajuste: apagado no suena; al encenderlo suena', () => {
    writeSpeechPreferences({ autoplay: false });
    renderHook(() => useAutoplaySlow('apple'));
    expect(tts.speak).not.toHaveBeenCalled();

    act(() => {
      writeSpeechPreferences({ autoplay: true });
    });
    expect(spoken()).toEqual([['apple', 0.75]]);
  });

  it('con enabled=false o texto vacío no suena', () => {
    renderHook(() => useAutoplaySlow('apple', { enabled: false }));
    renderHook(() => useAutoplaySlow('  '));
    renderHook(() => useAutoplaySlow(null));
    expect(tts.speak).not.toHaveBeenCalled();
  });

  it('espera a que carguen las voces y entonces suena', () => {
    tts = installSpeechSynthesisMock({ asyncVoices: true });
    renderHook(() => useAutoplaySlow('apple'));
    expect(tts.speak).not.toHaveBeenCalled();
    tts.setVoices();
    expect(spoken()).toEqual([['apple', 0.75]]);
  });

  it('sin voces en inglés, sin síntesis o si el navegador lo bloquea, no falla', () => {
    tts = installSpeechSynthesisMock({ voices: [] });
    renderHook(() => useAutoplaySlow('apple'));
    expect(tts.speak).not.toHaveBeenCalled();

    uninstallSpeechSynthesisMock();
    expect(() => renderHook(() => useAutoplaySlow('apple'))).not.toThrow();

    // Chrome sin un toque previo: 'not-allowed'. Se queda en silencio.
    tts = installSpeechSynthesisMock();
    renderHook(() => useAutoplaySlow('apple'));
    expect(() => tts.fail('not-allowed')).not.toThrow();
  });
});
