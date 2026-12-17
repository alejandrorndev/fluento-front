import { http, HttpResponse } from 'msw';
import type { DashboardUserDto } from '@/features/dashboard/api';
import type { MeDto, UpdateMeDto } from '@/features/profile/api';
import { apiUrl } from '@/test/server';
import { toDashboard, type DashboardOverrides } from './dashboard';

/**
 * Imitación con estado de `PATCH /me` y `GET /dashboard`: el nivel guardado se ve en el panel.
 * `requests` guarda el cuerpo de cada `PATCH`.
 */
export function createProfileApi(
  user: Partial<DashboardUserDto> = {},
  overrides: Omit<DashboardOverrides, 'user'> = {},
) {
  let current: Partial<DashboardUserDto> = { ...user };
  const requests: UpdateMeDto[] = [];

  const handlers = [
    http.get(apiUrl('/dashboard'), () =>
      HttpResponse.json(toDashboard({ ...overrides, user: current })),
    ),
    http.patch(apiUrl('/me'), async ({ request }) => {
      const body = (await request.json()) as UpdateMeDto;
      requests.push(body);
      const cefrLevel = body.cefrLevel ?? current.cefrLevel ?? 'A1';
      current = { ...current, cefrLevel, levelChosen: true };
      const me: MeDto = {
        name: 'Estudiante',
        cefrLevel,
        levelChosen: true,
        levelSource: 'manual',
        levelChosenAt: new Date().toISOString(),
        kind: 'registered',
        email: 'estudiante@example.com',
        hasRecoveryCode: false,
      };
      return HttpResponse.json(me);
    }),
  ];

  return { handlers, requests };
}

/** `POST /me/level-up/dismiss` (204); `calls` cuenta las veces que se llamó. */
export function createDismissLevelUpApi() {
  const state = { calls: 0 };
  const handler = http.post(apiUrl('/me/level-up/dismiss'), () => {
    state.calls += 1;
    return new HttpResponse(null, { status: 204 });
  });
  return { handler, state };
}
