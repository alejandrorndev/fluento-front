import { ApiError } from '@/shared/api/api-error';
import {
  emptyMyWordValues,
  errorsFromApi,
  toCreateBody,
  toUpdateBody,
  validateMyWord,
  type MyWordFormValues,
} from './my-word-form';

const valid: MyWordFormValues = {
  term: 'standup',
  meaningEs: 'reunión diaria',
  partOfSpeech: 'noun',
  cefrLevel: '',
  exampleEn: '',
  exampleEs: '',
};

describe('formulario de palabra propia', () => {
  describe('validateMyWord', () => {
    it('acepta una palabra con lo obligatorio', () => {
      expect(validateMyWord(valid)).toEqual({});
    });

    it('pide palabra, significado y tipo', () => {
      expect(validateMyWord(emptyMyWordValues)).toEqual({
        term: 'Escribe la palabra en inglés.',
        meaningEs: 'Escribe qué significa en español.',
        partOfSpeech: 'Elige el tipo de palabra.',
      });
      expect(validateMyWord({ ...valid, term: '   ' }).term).toBe('Escribe la palabra en inglés.');
    });

    it('limita la palabra a 60 caracteres y el significado a 120, sin contar los espacios de los bordes', () => {
      expect(validateMyWord({ ...valid, term: 'a'.repeat(60) })).toEqual({});
      expect(validateMyWord({ ...valid, term: ` ${'a'.repeat(60)} ` })).toEqual({});
      expect(validateMyWord({ ...valid, term: 'a'.repeat(61) }).term).toBe(
        'Usa como máximo 60 caracteres.',
      );
      expect(validateMyWord({ ...valid, meaningEs: 'b'.repeat(120) })).toEqual({});
      expect(validateMyWord({ ...valid, meaningEs: 'b'.repeat(121) }).meaningEs).toBe(
        'Usa como máximo 120 caracteres.',
      );
    });

    it('la frase de ejemplo debe incluir la palabra, sin distinguir mayúsculas', () => {
      expect(validateMyWord({ ...valid, exampleEn: 'Our STANDUP starts at nine.' })).toEqual({});
      expect(validateMyWord({ ...valid, exampleEn: 'Our meeting starts at nine.' })).toEqual({
        exampleEn: 'La frase debe incluir «standup».',
      });
    });
  });

  it('toCreateBody recorta los textos y omite los opcionales vacíos', () => {
    expect(toCreateBody({ ...valid, term: ' standup ', exampleEs: '  ' })).toEqual({
      term: 'standup',
      meaningEs: 'reunión diaria',
      partOfSpeech: 'noun',
    });
    expect(
      toCreateBody({
        ...valid,
        cefrLevel: 'A2',
        exampleEn: 'The standup is short.',
        exampleEs: 'La reunión diaria es corta.',
      }),
    ).toEqual({
      term: 'standup',
      meaningEs: 'reunión diaria',
      partOfSpeech: 'noun',
      cefrLevel: 'A2',
      exampleEn: 'The standup is short.',
      exampleEs: 'La reunión diaria es corta.',
    });
  });

  it('toUpdateBody envía solo lo que cambió, y null al vaciar un ejemplo', () => {
    const initial: MyWordFormValues = {
      ...valid,
      cefrLevel: 'B1',
      exampleEn: 'The standup is short.',
      exampleEs: 'La reunión diaria es corta.',
    };
    expect(toUpdateBody(initial, { ...initial, term: 'standup ' })).toEqual({});
    expect(
      toUpdateBody(initial, {
        ...initial,
        meaningEs: 'reunión de equipo',
        cefrLevel: 'A2',
        exampleEn: '',
      }),
    ).toEqual({ meaningEs: 'reunión de equipo', cefrLevel: 'A2', exampleEn: null });
  });

  describe('errorsFromApi', () => {
    it('lleva el duplicado al campo de la palabra', () => {
      const error = new ApiError(409, 'WORD_ALREADY_EXISTS', 'Ya existe.');
      expect(errorsFromApi(error)).toEqual({
        fieldErrors: { term: 'Ya tienes esta palabra en tu lista.' },
        formError: null,
      });
    });

    it('lleva los errores de validación a sus campos, con mensajes en español', () => {
      const error = new ApiError(400, 'VALIDATION_ERROR', 'Los datos enviados no son válidos.', [
        { field: 'exampleEn', messages: ['exampleEn must contain term'] },
        { field: 'meaningEs', messages: ['meaningEs must be shorter than or equal to 120'] },
      ]);
      expect(errorsFromApi(error)).toEqual({
        fieldErrors: {
          exampleEn: 'Revisa la frase: debe incluir la palabra.',
          meaningEs: 'Revisa el significado: de 1 a 120 caracteres.',
        },
        formError: null,
      });
    });

    it('lo que no es de un campo queda como error del formulario', () => {
      const limit = new ApiError(
        409,
        'MY_WORDS_LIMIT_REACHED',
        'Llegaste al máximo de 500 palabras.',
      );
      expect(errorsFromApi(limit)).toEqual({
        fieldErrors: {},
        formError: 'Llegaste al máximo de 500 palabras.',
      });
      const unknownField = new ApiError(400, 'VALIDATION_ERROR', 'Los datos no son válidos.', [
        { field: 'topicId', messages: ['nope'] },
      ]);
      expect(errorsFromApi(unknownField).formError).toBe('Los datos no son válidos.');
    });
  });
});
