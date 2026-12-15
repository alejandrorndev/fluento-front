import { resolveApiBaseUrl } from './api-base-url';

describe('resolveApiBaseUrl', () => {
  it('sin definir o vacía: base relativa (mismo origen, como en Vercel)', () => {
    expect(resolveApiBaseUrl(undefined)).toBe('');
    expect(resolveApiBaseUrl('')).toBe('');
    expect(resolveApiBaseUrl('   ')).toBe('');
  });

  it('con valor: la URL del back tal cual (desarrollo local)', () => {
    expect(resolveApiBaseUrl('http://localhost:3000')).toBe('http://localhost:3000');
  });

  it('quita espacios y barras finales', () => {
    expect(resolveApiBaseUrl(' http://localhost:3000/ ')).toBe('http://localhost:3000');
    expect(resolveApiBaseUrl('https://api.example.com//')).toBe('https://api.example.com');
  });

  it('con base relativa las rutas quedan en el mismo origen', () => {
    expect(`${resolveApiBaseUrl('')}/api/v1/me`).toBe('/api/v1/me');
  });
});
