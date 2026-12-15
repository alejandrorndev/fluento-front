import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { achievementsQueryKey } from '@/features/achievements/queries';
import { achievement } from '@/test/fixtures/achievements';
import { progressFixture } from '@/test/fixtures/progress';
import { renderWithProviders } from '@/test/render';
import type { ProgressUpdateDto } from './api-types';
import { streakToastText, useProgressUpdate } from './use-progress-update';

/** Arnés: un botón que "recibe" el `progress` como lo haría una mutación. */
function Receiver({ progress }: { progress: ProgressUpdateDto | undefined }) {
  const progressUpdate = useProgressUpdate();
  return (
    <button type="button" onClick={() => progressUpdate(progress)}>
      Recibir
    </button>
  );
}

const toastRegion = () => screen.getByRole('region', { name: 'Avisos' });

async function receive(progress: ProgressUpdateDto | undefined) {
  const user = userEvent.setup();
  const view = renderWithProviders(<Receiver progress={progress} />);
  const invalidate = jest.spyOn(view.queryClient, 'invalidateQueries');
  await user.click(screen.getByRole('button', { name: 'Recibir' }));
  return { ...view, invalidate };
}

describe('useProgressUpdate', () => {
  it('sin racha nueva ni logros solo invalida los totales y el panel', async () => {
    const { invalidate } = await receive(progressFixture());

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me', 'stats'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: achievementsQueryKey });
    expect(within(toastRegion()).queryByRole('status')).not.toBeInTheDocument();
  });

  it('avisa la racha con el bono diario cuando la acción la movió', async () => {
    await receive(progressFixture({ streakExtended: true, currentStreak: 4, dailyBonus: 5 }));

    expect(within(toastRegion()).getByRole('status')).toHaveTextContent(
      '¡Racha de 4 días! +5 bono diario',
    );
  });

  it('sin bono diario la racha va sola', async () => {
    await receive(progressFixture({ streakExtended: true, currentStreak: 2, dailyBonus: 0 }));

    const toast = within(toastRegion()).getByRole('status');
    expect(toast).toHaveTextContent('¡Racha de 2 días!');
    expect(toast).not.toHaveTextContent('bono');
  });

  it('avisa cada logro nuevo una sola vez e invalida la lista de logros', async () => {
    const { invalidate } = await receive(
      progressFixture({ newAchievements: [achievement('streak-3'), achievement('words-10')] }),
    );

    const toasts = within(toastRegion()).getAllByRole('status');
    expect(toasts).toHaveLength(2);
    expect(toasts[0]).toHaveTextContent('¡Logro desbloqueado! En racha I');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: achievementsQueryKey });
  });

  it('sin `progress` invalida igual y no avisa nada', async () => {
    const { invalidate } = await receive(undefined);

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me', 'stats'] });
    expect(within(toastRegion()).queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('streakToastText', () => {
  it('usa el singular con un día', () => {
    expect(streakToastText({ currentStreak: 1, dailyBonus: 10 })).toEqual({
      title: '¡Racha de 1 día!',
      message: '+10 bono diario',
    });
  });
});
