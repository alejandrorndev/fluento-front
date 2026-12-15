import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { routes } from '@/app/routes';
import { achievement, toAchievements } from '@/test/fixtures/achievements';
import { renderWithProviders } from '@/test/render';
import { apiUrl, server } from '@/test/server';
import { freezeToday } from '@/test/today';
import { TOAST_DURATION_MS } from '@/shared/ui/toast/ToastProvider';
import type { AchievementDto } from './api';
import { NewAchievements } from './NewAchievements';
import { achievementsQueryKey, useAchievementsReceived } from './queries';

const achievementsUrl = apiUrl('/achievements');
const renderAt = (route: string) => renderWithProviders(null, { route, routes });

afterEach(() => jest.useRealTimers());

describe('página de logros', () => {
  beforeEach(() => freezeToday());

  it('muestra cuántos van desbloqueados con su barra y el catálogo en orden', async () => {
    renderAt('/achievements');

    expect(await screen.findByText(/de 20 desbloqueados/)).toHaveTextContent(
      '7 de 20 desbloqueados',
    );
    expect(screen.getByRole('progressbar', { name: 'Logros desbloqueados' })).toHaveAttribute(
      'aria-valuetext',
      '7 de 20 logros',
    );
    expect(screen.getByText('Te faltan 13. ¡Sigue así!')).toBeInTheDocument();

    const grid = screen.getByRole('list', { name: 'Catálogo de logros' });
    const cards = within(grid).getAllByRole('article');
    expect(cards).toHaveLength(20);
    expect(cards[0]).toHaveAccessibleName('Primer paso, desbloqueado el 1 de diciembre');
    expect(cards[19]).toHaveAccessibleName('Tema completo, bloqueado, 40 de 45');
  });

  it('desbloqueado: a color, con la fecha y sin barra', async () => {
    renderAt('/achievements');

    const card = await screen.findByRole('article', {
      name: 'En racha I, desbloqueado el 15 de diciembre',
    });
    expect(within(card).getByText('Desbloqueado el 15 de diciembre')).toBeInTheDocument();
    expect(within(card).queryByRole('progressbar')).not.toBeInTheDocument();
    expect(within(card).getByText('🔥')).not.toHaveClass('grayscale');
  });

  it('bloqueado con progreso: ícono en gris y barra "34 de 50"', async () => {
    renderAt('/achievements');

    const card = await screen.findByRole('article', {
      name: 'Coleccionista II, bloqueado, 34 de 50',
    });
    expect(within(card).getByText('Empieza 50 palabras.')).toBeInTheDocument();
    const bar = within(card).getByRole('progressbar', { name: 'Progreso de Coleccionista II' });
    expect(bar).toHaveAttribute('aria-valuenow', '34');
    expect(bar).toHaveAttribute('aria-valuemax', '50');
    expect(bar.firstElementChild).toHaveStyle({ width: '68%' });
    expect(within(card).getByText('📚')).toHaveClass('grayscale');
    expect(within(card).getByText('🔒')).toBeInTheDocument();
  });

  it('bloqueado sin progreso: solo "Bloqueado"', async () => {
    server.use(
      http.get(achievementsUrl, () => HttpResponse.json(toAchievements({ 'perfect-session': {} }))),
    );
    renderAt('/achievements');

    const card = await screen.findByRole('article', { name: 'Sin errores, bloqueado' });
    expect(within(card).getByText('Bloqueado')).toBeInTheDocument();
    expect(within(card).queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByText(/de 20 desbloqueados/)).toHaveTextContent('0 de 20 desbloqueados');
  });

  it('muestra el año si el desbloqueo no es de este año', async () => {
    server.use(
      http.get(achievementsUrl, () =>
        HttpResponse.json(
          toAchievements({ 'first-session': { unlockedAt: '2025-03-03T15:00:00.000Z' } }),
        ),
      ),
    );
    renderAt('/achievements');

    expect(
      await screen.findByRole('article', {
        name: 'Primer paso, desbloqueado el 3 de marzo de 2025',
      }),
    ).toBeInTheDocument();
  });

  it('muestra el error y, al reintentar, carga los logros', async () => {
    server.use(
      http.get(
        achievementsUrl,
        () =>
          HttpResponse.json(
            { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado.' },
            { status: 500 },
          ),
        { once: true },
      ),
    );
    const user = userEvent.setup();
    renderAt('/achievements');

    const alert = await screen.findByRole('alert');
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText(/de 20 desbloqueados/)).toBeInTheDocument();
  });
});

describe('navegación', () => {
  it('"Logros" está en la navegación y lleva a /achievements', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Principal' });

    await user.click(within(nav).getByRole('link', { name: 'Logros' }));

    expect(router.state.location.pathname).toBe('/achievements');
    expect(within(nav).getByRole('link', { name: 'Logros' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(await screen.findByRole('heading', { name: 'Logros', level: 1 })).toBeInTheDocument();
  });
});

describe('tarjeta del panel', () => {
  it('muestra "🏅 7/20 logros", los últimos íconos y enlaza a /achievements', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/');

    const card = await screen.findByRole('region', { name: 'Logros' });
    expect(card).toHaveTextContent('🏅 7/20 logros');
    expect(within(card).getByRole('progressbar')).toHaveAttribute(
      'aria-valuetext',
      '7 de 20 logros',
    );
    const recent = await within(card).findByRole('list', { name: 'Últimos logros' });
    // Del más reciente al más antiguo; como mucho cuatro.
    expect(
      within(recent)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['🔥En racha I', '📖Gramático I', '🏆Maestro I', '❤️Superviviente I']);

    await user.click(within(card).getByRole('link', { name: 'Ver logros' }));
    expect(router.state.location.pathname).toBe('/achievements');
    expect(await screen.findByText(/de 20 desbloqueados/)).toBeInTheDocument();
  });
});

/** Arnés: un botón que "recibe" logros como lo haría una acción. */
function Receiver({ achievements }: { achievements: AchievementDto[] }) {
  const received = useAchievementsReceived();
  return (
    <button type="button" onClick={() => received(achievements)}>
      Recibir
    </button>
  );
}

const toastRegion = () => screen.getByRole('region', { name: 'Avisos' });

describe('aviso de logro', () => {
  it('muestra un aviso por logro, invalida logros y panel, y se cierra con su botón', async () => {
    const user = userEvent.setup();
    const { queryClient } = renderWithProviders(
      <Receiver achievements={[achievement('first-session'), achievement('words-10')]} />,
    );
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await user.click(screen.getByRole('button', { name: 'Recibir' }));

    const toasts = within(toastRegion()).getAllByRole('status');
    expect(toasts).toHaveLength(2);
    expect(toasts[0]).toHaveTextContent('🏅 ¡Logro desbloqueado! Primer paso');
    expect(toasts[1]).toHaveTextContent('🏅 ¡Logro desbloqueado! Coleccionista I');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: achievementsQueryKey });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });

    await user.click(within(toasts[0]).getByRole('button', { name: 'Cerrar aviso' }));
    expect(within(toastRegion()).getAllByRole('status')).toHaveLength(1);
  });

  it('se va solo a los ~5 s', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<Receiver achievements={[achievement('streak-3')]} />);

    await user.click(screen.getByRole('button', { name: 'Recibir' }));
    expect(within(toastRegion()).getByRole('status')).toHaveTextContent('En racha I');

    act(() => jest.advanceTimersByTime(TOAST_DURATION_MS - 100));
    expect(within(toastRegion()).getByRole('status')).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(200));
    expect(within(toastRegion()).queryByRole('status')).not.toBeInTheDocument();
  });

  it('sin logros no muestra nada ni invalida', async () => {
    const user = userEvent.setup();
    const { queryClient } = renderWithProviders(<Receiver achievements={[]} />);
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await user.click(screen.getByRole('button', { name: 'Recibir' }));

    expect(within(toastRegion()).queryByRole('status')).not.toBeInTheDocument();
    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('tarjetas de logros nuevos', () => {
  it('lista los logros con nombre y descripción y enlaza a la página', () => {
    renderWithProviders(
      <NewAchievements achievements={[achievement('first-session'), achievement('words-10')]} />,
    );

    const section = screen.getByRole('region', { name: '¡Logros desbloqueados!' });
    expect(within(section).getAllByRole('listitem')).toHaveLength(2);
    expect(section).toHaveTextContent('Primer pasoCompleta tu primera sesión de estudio.');
    expect(within(section).getByRole('link', { name: 'Ver mis logros' })).toHaveAttribute(
      'href',
      '/achievements',
    );
  });

  it('sin logros no muestra nada', () => {
    renderWithProviders(<NewAchievements achievements={[]} />);
    expect(screen.queryByRole('region', { name: /logro/i })).not.toBeInTheDocument();
  });
});
