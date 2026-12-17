import { act, renderHook } from '@testing-library/react';
import {
  DEFAULT_SPEECH_PREFERENCES,
  readSpeechPreferences,
  SPEECH_PREFERENCES_KEY,
  useSpeechPreferences,
  writeSpeechPreferences,
} from './preferences';

beforeEach(() => localStorage.clear());

describe('preferencias de voz', () => {
  it('por defecto: en-US, voz automática y velocidad normal', () => {
    expect(readSpeechPreferences()).toEqual({
      accent: 'en-US',
      voiceURI: null,
      rate: 1,
      autoplay: true,
    });
  });

  it('guarda cambios parciales en localStorage', () => {
    writeSpeechPreferences({ accent: 'en-GB' });
    writeSpeechPreferences({ rate: 0.75 });

    expect(JSON.parse(localStorage.getItem(SPEECH_PREFERENCES_KEY)!)).toEqual({
      accent: 'en-GB',
      voiceURI: null,
      rate: 0.75,
      autoplay: true,
    });
    expect(readSpeechPreferences()).toEqual({
      accent: 'en-GB',
      voiceURI: null,
      rate: 0.75,
      autoplay: true,
    });
  });

  it('descarta valores corruptos o inválidos', () => {
    localStorage.setItem(SPEECH_PREFERENCES_KEY, '{no es json');
    expect(readSpeechPreferences()).toEqual(DEFAULT_SPEECH_PREFERENCES);

    localStorage.setItem(
      SPEECH_PREFERENCES_KEY,
      JSON.stringify({ accent: 'fr-FR', voiceURI: 42, rate: 2 }),
    );
    expect(readSpeechPreferences()).toEqual(DEFAULT_SPEECH_PREFERENCES);

    localStorage.setItem(
      SPEECH_PREFERENCES_KEY,
      JSON.stringify({ accent: 'en-GB', voiceURI: 'Daniel', rate: 0.75, autoplay: false }),
    );
    expect(readSpeechPreferences()).toEqual({
      accent: 'en-GB',
      voiceURI: 'Daniel',
      rate: 0.75,
      autoplay: false,
    });
  });

  it('el hook se actualiza en todos los que lo usan', () => {
    const first = renderHook(() => useSpeechPreferences());
    const second = renderHook(() => useSpeechPreferences());

    act(() => first.result.current.updatePreferences({ accent: 'en-GB', voiceURI: 'Daniel' }));

    expect(second.result.current.preferences).toEqual({
      accent: 'en-GB',
      voiceURI: 'Daniel',
      rate: 1,
      autoplay: true,
    });
  });
});
