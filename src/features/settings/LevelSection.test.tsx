import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MeDto } from '@/features/profile/api';
import { registeredMe } from '@/test/fixtures/auth';
import { createPlacementApi, PLACEMENT_ATTEMPT_ID } from '@/test/fixtures/placement';
import { createProfileApi } from '@/test/fixtures/profile';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { LevelSection } from './LevelSection';

const me = (overrides: Partial<MeDto> = {}): MeDto => ({
  ...registeredMe,
  cefrLevel: 'B1',
  levelSource: 'manual',
  levelChosenAt: new Date(2026, 11, 16, 12).toISOString(),
  ...overrides,
});

const renderSection = (user: MeDto = me()) =>
  renderWithProviders(<LevelSection />, { route: '/settings', me: user });

const region = () => screen.getByRole('region', { name: 'Nivel de inglés' });

describe('Ajustes → Nivel', () => {
  it('muestra el nivel, su origen, su descriptor y el enlace al examen', () => {
    renderSection();

    expect(region()).toHaveTextContent('B1 · Intermedio');
    expect(region()).toHaveTextContent('Elegido por ti el 16 dic');
    expect(region()).toHaveTextContent(
      'Puedo desenvolverme en un viaje y en situaciones cotidianas.',
    );
    expect(within(region()).getByRole('link', { name: 'Hacer el examen' })).toHaveAttribute(
      'href',
      '/placement',
    );
  });

  it('con un examen a medias, "Continuar el examen" lleva a él', async () => {
    server.use(...createPlacementApi({ openAnswered: 3 }).handlers);
    renderSection();

    expect(
      await within(region()).findByRole('link', { name: 'Continuar el examen' }),
    ).toHaveAttribute('href', `/placement/${PLACEMENT_ATTEMPT_ID}`);
    expect(
      within(region()).queryByRole('link', { name: 'Hacer el examen' }),
    ).not.toBeInTheDocument();
  });

  it('nivel por defecto y según el examen', () => {
    const { unmount } = renderSection(me({ levelSource: null, levelChosenAt: null }));
    expect(region()).toHaveTextContent('Nivel por defecto');
    unmount();

    renderSection(me({ levelSource: 'placement' }));
    expect(region()).toHaveTextContent('Según tu examen del 16 dic');
  });

  it('subir de nivel guarda sin confirmar y actualiza la sección', async () => {
    const api = createProfileApi({ cefrLevel: 'B1', levelChosen: true });
    server.use(...api.handlers);
    const user = userEvent.setup();
    renderSection();

    await user.click(screen.getByRole('button', { name: 'Cambiar nivel' }));
    const dialog = screen.getByRole('dialog', { name: 'Cambia tu nivel de inglés' });
    await user.click(within(dialog).getByRole('radio', { name: 'B2 · Intermedio alto' }));
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.requests).toEqual([{ cefrLevel: 'B2' }]);
    expect(region()).toHaveTextContent('B2 · Intermedio alto');
    expect(within(region()).getByRole('status')).toHaveTextContent('¡Listo! Ahora estudias en B2.');
  });

  it('bajar pide confirmación; "Volver" no guarda', async () => {
    const api = createProfileApi({ cefrLevel: 'B1', levelChosen: true });
    server.use(...api.handlers);
    const user = userEvent.setup();
    renderSection();

    await user.click(screen.getByRole('button', { name: 'Cambiar nivel' }));
    await user.click(screen.getByRole('radio', { name: 'A1 · Principiante' }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    const confirm = screen.getByRole('dialog', { name: '¿Bajar a A1?' });
    expect(confirm).toHaveTextContent(
      'Las palabras que empezaste de B1 en adelante quedarán en pausa (las del nivel siguiente siguen en tu repaso). No se pierden: vuelven al subir de nivel.',
    );
    await user.click(within(confirm).getByRole('button', { name: 'Volver' }));
    expect(screen.getByRole('dialog', { name: 'Cambia tu nivel de inglés' })).toBeInTheDocument();
    expect(api.requests).toEqual([]);
  });

  it('bajar y confirmar guarda el nivel inferior', async () => {
    const api = createProfileApi({ cefrLevel: 'B1', levelChosen: true });
    server.use(...api.handlers);
    const user = userEvent.setup();
    renderSection();

    await user.click(screen.getByRole('button', { name: 'Cambiar nivel' }));
    await user.click(screen.getByRole('radio', { name: 'A2 · Básico' }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await user.click(screen.getByRole('button', { name: 'Sí, bajar a A2' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.requests).toEqual([{ cefrLevel: 'A2' }]);
    expect(region()).toHaveTextContent('A2 · Básico');
  });
});
