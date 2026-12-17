import { type ApiError, validationDetails } from '@/shared/api/api-error';
import {
  MyWordsErrorCode,
  type CefrLevel,
  type CreateMyWordBody,
  type PartOfSpeech,
  type UpdateMyWordBody,
  type WordDto,
} from './api';

/* Formulario de una palabra propia: valores, validación (igual a la del back) y cuerpos de la API. */

export const TERM_MAX = 60;
export const MEANING_MAX = 120;

/** Niveles que se pueden elegir para una palabra propia (el back acepta todo el MCER). */
export const MY_WORD_LEVELS = [
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
  'C2',
] as const satisfies readonly CefrLevel[];

/** Valores tal como se escriben; `''` es "sin elegir" o "vacío". */
export type MyWordFormValues = {
  term: string;
  meaningEs: string;
  partOfSpeech: PartOfSpeech | '';
  cefrLevel: CefrLevel | '';
  exampleEn: string;
  exampleEs: string;
};

export type MyWordField = keyof MyWordFormValues;
export type MyWordFieldErrors = Partial<Record<MyWordField, string>>;

export const MY_WORD_FIELDS: MyWordField[] = [
  'term',
  'meaningEs',
  'partOfSpeech',
  'cefrLevel',
  'exampleEn',
  'exampleEs',
];

export const emptyMyWordValues: MyWordFormValues = {
  term: '',
  meaningEs: '',
  partOfSpeech: '',
  cefrLevel: '',
  exampleEn: '',
  exampleEs: '',
};

/** Valores iniciales para editar una palabra propia. */
export function valuesFromWord(word: WordDto): MyWordFormValues {
  return {
    term: word.term,
    meaningEs: word.meaningEs,
    partOfSpeech: word.partOfSpeech,
    cefrLevel: word.cefrLevel,
    exampleEn: word.exampleEn ?? '',
    exampleEs: word.exampleEs ?? '',
  };
}

const clean = (value: string) => value.trim();

/** Mismas reglas que el back: término 1–60, significado 1–120, tipo obligatorio y el ejemplo con el término. */
export function validateMyWord(values: MyWordFormValues): MyWordFieldErrors {
  const errors: MyWordFieldErrors = {};
  const term = clean(values.term);
  const meaningEs = clean(values.meaningEs);
  const exampleEn = clean(values.exampleEn);

  if (!term) errors.term = 'Escribe la palabra en inglés.';
  else if (term.length > TERM_MAX) errors.term = `Usa como máximo ${TERM_MAX} caracteres.`;

  if (!meaningEs) errors.meaningEs = 'Escribe qué significa en español.';
  else if (meaningEs.length > MEANING_MAX) {
    errors.meaningEs = `Usa como máximo ${MEANING_MAX} caracteres.`;
  }

  if (!values.partOfSpeech) errors.partOfSpeech = 'Elige el tipo de palabra.';

  if (exampleEn && term && !exampleEn.toLowerCase().includes(term.toLowerCase())) {
    errors.exampleEn = `La frase debe incluir «${term}».`;
  }
  return errors;
}

export function hasErrors(errors: MyWordFieldErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/** Cuerpo de `POST /my-words`; los opcionales vacíos no se envían. Supone valores ya validados. */
export function toCreateBody(values: MyWordFormValues): CreateMyWordBody {
  const body: CreateMyWordBody = {
    term: clean(values.term),
    meaningEs: clean(values.meaningEs),
    partOfSpeech: values.partOfSpeech as PartOfSpeech,
  };
  if (values.cefrLevel) body.cefrLevel = values.cefrLevel;
  if (clean(values.exampleEn)) body.exampleEn = clean(values.exampleEn);
  if (clean(values.exampleEs)) body.exampleEs = clean(values.exampleEs);
  return body;
}

/**
 * Cuerpo de `PATCH /my-words/:id`: solo lo que cambió. Un ejemplo que se vacía se envía como `null`.
 * Devuelve un objeto vacío si no hay cambios.
 */
export function toUpdateBody(
  initial: MyWordFormValues,
  values: MyWordFormValues,
): UpdateMyWordBody {
  const body: UpdateMyWordBody = {};
  const changed = (field: MyWordField) => clean(initial[field]) !== clean(values[field]);

  if (changed('term')) body.term = clean(values.term);
  if (changed('meaningEs')) body.meaningEs = clean(values.meaningEs);
  if (changed('partOfSpeech') && values.partOfSpeech) body.partOfSpeech = values.partOfSpeech;
  if (changed('cefrLevel') && values.cefrLevel) body.cefrLevel = values.cefrLevel;
  if (changed('exampleEn')) body.exampleEn = clean(values.exampleEn) || null;
  if (changed('exampleEs')) body.exampleEs = clean(values.exampleEs) || null;
  return body;
}

/** Mensaje en español para un campo que el back rechazó (sus mensajes pueden venir en inglés). */
const serverFieldMessages: Record<MyWordField, string> = {
  term: `Revisa la palabra: de 1 a ${TERM_MAX} caracteres.`,
  meaningEs: `Revisa el significado: de 1 a ${MEANING_MAX} caracteres.`,
  partOfSpeech: 'Elige un tipo de palabra válido.',
  cefrLevel: 'Elige un nivel válido.',
  exampleEn: 'Revisa la frase: debe incluir la palabra.',
  exampleEs: 'Revisa la traducción del ejemplo.',
};

const isField = (field: string): field is MyWordField =>
  (MY_WORD_FIELDS as string[]).includes(field);

/**
 * Lleva un error del back a los campos del formulario. Lo que no corresponde a un campo
 * (límite, red, servidor…) queda como `formError`.
 */
export function errorsFromApi(error: ApiError): {
  fieldErrors: MyWordFieldErrors;
  formError: string | null;
} {
  if (error.code === MyWordsErrorCode.AlreadyExists) {
    return { fieldErrors: { term: 'Ya tienes esta palabra en tu lista.' }, formError: null };
  }
  const details = validationDetails(error);
  if (error.code === MyWordsErrorCode.ValidationError && details.length) {
    const fieldErrors: MyWordFieldErrors = {};
    for (const { field } of details) {
      if (isField(field)) fieldErrors[field] = serverFieldMessages[field];
    }
    if (hasErrors(fieldErrors)) return { fieldErrors, formError: null };
  }
  return { fieldErrors: {}, formError: error.message };
}
