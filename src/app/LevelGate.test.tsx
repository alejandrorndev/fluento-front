import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routes } from '@/app/routes';
import { registeredMe } from '@/test/fixtures/auth';
import { createProfileApi } from '@/test/fixtures/profile';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { LEVEL_GATE_SEEN_KEY } from './LevelGate';

const noLevel = { ...registeredMe, levelChosen: false };
const gate = () => screen.queryByRole('dialog', { name: '¿Cuál es tu nivel de inglés?' });

beforeEach(() => sessionStorage.clear());

describe('LevelGate', () => {
  it('sin nivel elegido abre la bienvenida en una sección de aprendizaje', async () => {
    renderWithProviders(null, { route: '/vocabulary', routes, me: noLevel });

    const dialog = await screen.findByRole('dialog', { name: '¿Cuál es tu nivel de inglés?' });
    expect(
      within(dialog).getByRole('button', { name: 'Empezar desde cero (A1)' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Hacer el examen (≈10 min)' })).toHaveAttribute(
      'href',
      '/placement',
    );
    expect(within(dialog).getByRole('button', { name: 'Elegir mi nivel' })).toBeInTheDocument();
  });

  it('cerrar sin elegir no guarda nada y no vuelve a salir en esta sesión del navegador', async () => {
    const api = createProfileApi({ levelChosen: false });
    server.use(...api.handlers);
    const user = userEvent.setup();
    const { router } = renderWithProviders(null, { route: '/vocabulary', routes, me: noLevel });

    await screen.findByRole('dialog');
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(gate()).not.toBeInTheDocument();
    expect(sessionStorage.getItem(LEVEL_GATE_SEEN_KEY)).toBe('1');
    expect(api.requests).toEqual([]);

    await router.navigate('/grammar');
    expect(gate()).not.toBeInTheDocument();
  });

  it('con la marca de sessionStorage no se muestra', () => {
    sessionStorage.setItem(LEVEL_GATE_SEEN_KEY, '1');
    renderWithProviders(null, { route: '/vocabulary', routes, me: noLevel });

    expect(gate()).not.toBeInTheDocument();
  });

  it('con el nivel elegido no se muestra', () => {
    renderWithProviders(null, { route: '/vocabulary', routes });

    expect(gate()).not.toBeInTheDocument();
  });

  it('elegir A1 guarda el nivel y cierra la bienvenida', async () => {
    const api = createProfileApi({ levelChosen: false });
    server.use(...api.handlers);
    const user = userEvent.setup();
    renderWithProviders(null, { route: '/vocabulary', routes, me: noLevel });

    await user.click(await screen.findByRole('button', { name: 'Empezar desde cero (A1)' }));

    await waitFor(() => expect(gate()).not.toBeInTheDocument());
    expect(api.requests).toEqual([{ cefrLevel: 'A1' }]);
  });

  it('en el Inicio no abre el diálogo: la bienvenida va en la página', async () => {
    server.use(...createProfileApi({ levelChosen: false }).handlers);
    renderWithProviders(null, { route: '/', routes, me: noLevel });

    expect(
      await screen.findByRole('region', { name: '¿Cuál es tu nivel de inglés?' }),
    ).toBeInTheDocument();
    expect(gate()).not.toBeInTheDocument();
  });
});
