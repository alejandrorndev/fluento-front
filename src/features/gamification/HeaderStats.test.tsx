import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { routes } from '@/app/routes';
import { statsResolver } from '@/test/fixtures/gamification';
import { createStudyApi, SESSION_ID } from '@/test/fixtures/study';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';

const renderAt = (route: string) => renderWithProviders(null, { route, routes });
const headerStats = () => screen.findByRole('group', { name: 'Tus estadísticas' });
const streak = (group: HTMLElement) => within(group).getByText(/Racha:/).parentElement!;
const points = (group: HTMLElement) => within(group).getByText(/Puntos:/).parentElement!;

describe('estadísticas en la cabecera', () => {
  it('muestra la racha y los puntos con el nivel', async () => {
    renderAt('/');

    const stats = await headerStats();
    expect(streak(stats)).toHaveTextContent('🔥Racha: 4 días');
    expect(streak(stats)).not.toHaveClass('text-muted');
    expect(points(stats)).toHaveTextContent('⭐Puntos: 420, nivel 3Nv. 3');
  });

  it('con racha 0 la muestra atenuada', async () => {
    server.use(http.get(apiUrl('/me/stats'), statsResolver({ currentStreak: 0 })));
    renderAt('/');

    const stats = await headerStats();
    expect(streak(stats)).toHaveTextContent('Racha: 0 días');
    expect(streak(stats)).toHaveClass('text-muted');
  });

  it('si fallan no muestra nada y el resto de la página sigue', async () => {
    server.use(
      http.get(apiUrl('/me/stats'), () =>
        HttpResponse.json(
          { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Error' },
          { status: 500 },
        ),
      ),
    );
    renderAt('/');

    expect(await screen.findByRole('heading', { name: '¡Hola, Estudiante!' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Tus estadísticas' })).not.toBeInTheDocument();
    expect(screen.queryByText('Cargando tus puntos…')).not.toBeInTheDocument();
  });

  it('se actualiza sin recargar tras cada respuesta y al completar la sesión', async () => {
    const api = createStudyApi({ totalPoints: 420, currentStreak: 0, longestStreak: 2 });
    server.use(...api.handlers);
    // La primera respuesta del día ya dio la racha y el bono (corte 5.1): 420 + 30 + 10 + 10.
    api.answerInOrder([true, true]);
    const user = userEvent.setup();
    renderAt(`/study/${SESSION_ID}`);

    let stats = await headerStats();
    expect(points(stats)).toHaveTextContent('Puntos: 470');
    expect(streak(stats)).toHaveTextContent('Racha: 1 día');

    // Respuesta: +15 al total.
    await user.type(
      await screen.findByRole('textbox', { name: 'Palabra que falta' }),
      'deadline{Enter}',
    );
    await screen.findByRole('region', { name: 'Corrección' });
    stats = await headerStats();
    await within(stats).findByText((_, el) => el?.textContent === '⭐Puntos: 485, nivel 3Nv. 3');

    // Completar ya no suma bono ni mueve la racha: los totales siguen al día.
    await user.click(screen.getByRole('button', { name: 'Terminar sesión' }));
    await screen.findByRole('heading', { name: '¡Sesión completada!' });
    stats = await headerStats();
    await within(stats).findByText((_, el) => el?.textContent === '⭐Puntos: 485, nivel 3Nv. 3');
    expect(streak(stats)).toHaveTextContent('Racha: 1 día');
  });
});
