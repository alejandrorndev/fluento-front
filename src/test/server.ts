import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { achievementsResolver } from './fixtures/achievements';
import { registeredMe } from './fixtures/auth';
import { dashboardResolver } from './fixtures/dashboard';
import { healthOk } from './fixtures/health';
import { statsResolver } from './fixtures/gamification';
import { passwordResetVerifyResolver } from './fixtures/password-reset';
import { survivalStatusResolver } from './fixtures/survival-status';
import { topicsResolver, wordsResolver } from './fixtures/vocabulary';

/** URL de la API en las pruebas (la misma que devuelve el mock de `@/shared/config/env`). */
export const API_URL = 'http://localhost:3000';

export const apiUrl = (path: string) => `${API_URL}/api/v1${path}`;

/**
 * Respuestas por defecto: la API y la base de datos funcionan y hay sesión de un usuario
 * registrado (`registeredMe`). Cada prueba puede sobrescribirlas con `server.use`
 * (p. ej. `meHandler(guestMe)` o `meHandler(null)` de `fixtures/auth`).
 */
export const handlers = [
  http.get(apiUrl('/me'), () => HttpResponse.json(registeredMe)),
  http.get(apiUrl('/health'), () => HttpResponse.json(healthOk)),
  http.get(apiUrl('/topics'), topicsResolver),
  http.get(apiUrl('/words'), wordsResolver),
  http.get(apiUrl('/me/stats'), statsResolver()),
  http.get(apiUrl('/dashboard'), dashboardResolver()),
  http.get(apiUrl('/survival'), survivalStatusResolver()),
  http.get(apiUrl('/achievements'), achievementsResolver()),
  // Sin examen de nivel a medias ni resultado previo (el Inicio y Ajustes lo consultan).
  http.get(apiUrl('/placement/status'), () =>
    HttpResponse.json({ openAttemptId: null, lastResult: null, canStartAt: null }),
  ),
  http.post(apiUrl('/auth/password-reset/verify'), passwordResetVerifyResolver),
];

export const server = setupServer(...handlers);
