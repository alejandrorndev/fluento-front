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
      current = { ...current, cefrLevel: body.cefrLevel, levelChosen: true };
      const me: MeDto = { name: 'Estudiante', cefrLevel: body.cefrLevel, levelChosen: true };
      return HttpResponse.json(me);
    }),
  ];

  return { handlers, requests };
}
