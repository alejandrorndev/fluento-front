import type { components } from './schema';

type ErrorResponse = components['schemas']['ErrorResponseDto'];
export type ApiErrorDetail = components['schemas']['ErrorDetailDto'];
/**
 * `details` de un error del back: arreglo de errores por campo (validación) u objeto con datos del
 * error (p. ej. `{ requiredLevel }`, `{ reason }`, `{ canStartAt }`).
 */
export type ApiErrorDetails = NonNullable<ErrorResponse['details']>;

/** Código para los fallos en los que no hubo respuesta del servidor. */
export const NETWORK_ERROR = 'NETWORK_ERROR';

/** Error único que ve la interfaz, venga del servidor o de la red. */
export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: ApiErrorDetails;
  /** Con un 429: segundos que pide esperar el header `Retry-After`, si vino. */
  retryAfterSeconds?: number | null;

  constructor(statusCode: number, code: string, message: string, details?: ApiErrorDetails) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  get isNetworkError(): boolean {
    return this.code === NETWORK_ERROR;
  }
}

/** Errores por campo de un error de validación (`details` como arreglo); `[]` si no los trae. */
export function validationDetails(error: unknown): ApiErrorDetail[] {
  if (!(error instanceof ApiError)) return [];
  return Array.isArray(error.details) ? error.details : [];
}

/**
 * Valor `key` de los `details` de un error cuando vienen como objeto, si pasa `guard`; si no
 * (otro error, sin detalles, detalles de validación o valor de otro tipo), `null`.
 */
export function errorDetail<T>(
  error: unknown,
  key: string,
  guard: (value: unknown) => value is T,
): T | null {
  if (!(error instanceof ApiError)) return null;
  const { details } = error;
  if (typeof details !== 'object' || details === null || Array.isArray(details)) return null;
  const value = details[key];
  return guard(value) ? value : null;
}

/** Guarda para `errorDetail`: el valor es una cadena. */
export function isString(value: unknown): value is string {
  return typeof value === 'string';
}

/** Respuestas de un servidor que no está disponible todavía (arrancando, o la pasarela lo cortó). */
const UNAVAILABLE_STATUSES: ReadonlySet<number> = new Set([502, 503, 504]);

/**
 * Fallo pasajero que vale la pena reintentar: sin respuesta (red) o 502/503/504, p. ej. mientras
 * el back de Render se despierta. Un 4xx o un 500 no lo son: repetir daría lo mismo.
 */
export function isTransientError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.isNetworkError || UNAVAILABLE_STATUSES.has(error.statusCode))
  );
}

function isErrorResponse(body: unknown): body is ErrorResponse {
  if (typeof body !== 'object' || body === null) return false;
  const candidate = body as Record<string, unknown>;
  return (
    typeof candidate.statusCode === 'number' &&
    typeof candidate.code === 'string' &&
    typeof candidate.message === 'string'
  );
}

function genericErrorFor(statusCode: number): ApiError {
  if (statusCode === 404) {
    return new ApiError(statusCode, 'NOT_FOUND', 'No se encontró lo que buscabas.');
  }
  if (statusCode >= 500) {
    return new ApiError(
      statusCode,
      'INTERNAL_ERROR',
      'El servidor tuvo un problema. Inténtalo de nuevo en unos minutos.',
    );
  }
  return new ApiError(statusCode, 'UNEXPECTED_ERROR', 'Algo salió mal. Inténtalo de nuevo.');
}

/**
 * Convierte una respuesta HTTP fallida en `ApiError`.
 * Si el cuerpo trae el formato del back se usan sus valores; si no, un código y mensaje genéricos.
 */
export function apiErrorFromResponse(statusCode: number, body: unknown): ApiError {
  if (isErrorResponse(body)) {
    return new ApiError(body.statusCode, body.code, body.message, body.details);
  }
  return genericErrorFor(statusCode);
}

/** Lee `Retry-After` en segundos (el back no usa el formato de fecha). */
export function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

/** Convierte una excepción lanzada al hacer la petición (sin respuesta) en `ApiError`. */
export function apiErrorFromException(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  return new ApiError(
    0,
    NETWORK_ERROR,
    'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
  );
}
