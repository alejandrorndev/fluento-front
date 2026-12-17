import {
  ApiError,
  apiErrorFromException,
  apiErrorFromResponse,
  errorDetail,
  isString,
  NETWORK_ERROR,
  validationDetails,
} from './api-error';
import { request } from './client';

describe('apiErrorFromResponse', () => {
  it('usa los valores de una respuesta con el formato del back', () => {
    const error = apiErrorFromResponse(400, {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Los datos enviados no son válidos.',
      details: [{ field: 'topicId', messages: ['topicId must be a UUID'] }],
    });

    expect(error).toBeInstanceOf(ApiError);
    expect(error.statusCode).toBe(400);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toBe('Los datos enviados no son válidos.');
    expect(error.details).toEqual([{ field: 'topicId', messages: ['topicId must be a UUID'] }]);
  });

  it.each([
    [404, 'NOT_FOUND'],
    [500, 'INTERNAL_ERROR'],
    [502, 'INTERNAL_ERROR'],
    [418, 'UNEXPECTED_ERROR'],
  ])('con una respuesta %i sin formato usa el código genérico %s', (status, code) => {
    const error = apiErrorFromResponse(status, '<html>Bad Gateway</html>');

    expect(error.statusCode).toBe(status);
    expect(error.code).toBe(code);
    expect(error.message).not.toBe('');
  });

  it('trata como sin formato un cuerpo al que le faltan campos', () => {
    const error = apiErrorFromResponse(500, { statusCode: 500, message: 'x' });

    expect(error.code).toBe('INTERNAL_ERROR');
  });
});

describe('apiErrorFromException', () => {
  it('convierte un fallo de red en NETWORK_ERROR con mensaje en español', () => {
    const error = apiErrorFromException(new TypeError('Failed to fetch'));

    expect(error.code).toBe(NETWORK_ERROR);
    expect(error.statusCode).toBe(0);
    expect(error.isNetworkError).toBe(true);
    expect(error.message).toBe(
      'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
    );
  });

  it('devuelve tal cual un ApiError', () => {
    const original = new ApiError(409, 'NOTHING_TO_STUDY', 'Ya estás al día.');

    expect(apiErrorFromException(original)).toBe(original);
  });
});

describe('request', () => {
  const ok = new Response(null, { status: 200 });

  it('devuelve los datos de una respuesta correcta', async () => {
    await expect(request(() => Promise.resolve({ data: { a: 1 }, response: ok }))).resolves.toEqual(
      {
        a: 1,
      },
    );
  });

  it('lanza ApiError con los valores del back en una respuesta fallida', async () => {
    const body = { statusCode: 409, code: 'NOTHING_TO_STUDY', message: 'Ya estás al día.' };

    await expect(
      request(() =>
        Promise.resolve({ error: body, response: new Response(null, { status: 409 }) }),
      ),
    ).rejects.toMatchObject({ statusCode: 409, code: 'NOTHING_TO_STUDY' });
  });

  it('lanza NETWORK_ERROR si la petición no llega al servidor', async () => {
    await expect(
      request(() => Promise.reject(new TypeError('Failed to fetch'))),
    ).rejects.toMatchObject({ code: NETWORK_ERROR });
  });
});

describe('details del error', () => {
  const validation = new ApiError(400, 'VALIDATION_ERROR', 'No válido.', [
    { field: 'name', messages: ['name is required'] },
  ]);
  const cooldown = new ApiError(409, 'PLACEMENT_COOLDOWN', 'Espera.', {
    canStartAt: '2026-12-23T00:00:00.000Z',
    count: 3,
  });

  it('validationDetails devuelve los errores por campo solo si details es un arreglo', () => {
    expect(validationDetails(validation)).toEqual([
      { field: 'name', messages: ['name is required'] },
    ]);
    expect(validationDetails(cooldown)).toEqual([]);
    expect(validationDetails(new Error('x'))).toEqual([]);
  });

  it('errorDetail lee una clave de details como objeto si pasa la guarda', () => {
    expect(errorDetail(cooldown, 'canStartAt', isString)).toBe('2026-12-23T00:00:00.000Z');
    expect(errorDetail(cooldown, 'count', isString)).toBeNull();
    expect(errorDetail(cooldown, 'missing', isString)).toBeNull();
    expect(errorDetail(validation, 'field', isString)).toBeNull();
    expect(errorDetail({ details: { canStartAt: 'x' } }, 'canStartAt', isString)).toBeNull();
  });
});
